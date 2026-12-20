import { cacheRecipeImage } from '@/import/images/cache';
import * as FileSystem from 'expo-file-system/legacy';

jest.mock('expo-file-system/legacy', () => ({
  documentDirectory: 'file:///documents/',
  downloadAsync: jest.fn(),
  makeDirectoryAsync: jest.fn(),
  getInfoAsync: jest.fn(),
  EncodingType: { UTF8: 'utf8' },
}));

const downloadAsync = FileSystem.downloadAsync as jest.Mock;
const makeDirectoryAsync = FileSystem.makeDirectoryAsync as jest.Mock;
const getInfoAsync = FileSystem.getInfoAsync as jest.Mock;

describe('cacheRecipeImage', () => {
  beforeEach(() => {
    downloadAsync.mockReset();
    makeDirectoryAsync.mockReset();
    getInfoAsync.mockReset();
    makeDirectoryAsync.mockResolvedValue(undefined);
    getInfoAsync.mockResolvedValue({ exists: false });
  });

  it('returns local and file URIs unchanged', async () => {
    await expect(cacheRecipeImage('file:///photos/taco.jpg')).resolves.toBe(
      'file:///photos/taco.jpg',
    );
    await expect(cacheRecipeImage('/local/path.jpg')).resolves.toBe('/local/path.jpg');
    expect(downloadAsync).not.toHaveBeenCalled();
  });

  it('downloads https images into documentDirectory/recipe-images and returns the local URI', async () => {
    downloadAsync.mockResolvedValue({
      status: 200,
      uri: 'file:///documents/recipe-images/abc.jpg',
    });

    const local = await cacheRecipeImage('https://cdn.example.com/pasta.jpg');

    expect(makeDirectoryAsync).toHaveBeenCalled();
    expect(downloadAsync).toHaveBeenCalledWith(
      'https://cdn.example.com/pasta.jpg',
      expect.stringMatching(/^file:\/\/\/documents\/recipe-images\//),
      expect.any(Object),
    );
    expect(local).toMatch(/^file:\/\/\/documents\/recipe-images\//);
  });

  it('falls back to the remote URL when download fails (offline/web)', async () => {
    downloadAsync.mockRejectedValue(new Error('network down'));
    await expect(cacheRecipeImage('https://cdn.example.com/pasta.jpg')).resolves.toBe(
      'https://cdn.example.com/pasta.jpg',
    );
  });

  it('reuses an existing cached file without re-downloading', async () => {
    getInfoAsync.mockResolvedValue({ exists: true, isDirectory: false, size: 12_000 });
    const local = await cacheRecipeImage('https://cdn.example.com/pasta.jpg');
    expect(downloadAsync).not.toHaveBeenCalled();
    expect(local).toMatch(/^file:\/\/\/documents\/recipe-images\//);
  });

  it('rejects non-https remote schemes without attempting download', async () => {
    await expect(cacheRecipeImage('http://cdn.example.com/pasta.jpg')).resolves.toBe(
      'http://cdn.example.com/pasta.jpg',
    );
    expect(downloadAsync).not.toHaveBeenCalled();
  });
});
