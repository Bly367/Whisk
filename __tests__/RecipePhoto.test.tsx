import { fireEvent, render, screen } from '@testing-library/react-native';

import { RecipePhoto } from '@/components/recipes/RecipePhoto';
import { AppThemeProvider } from '@/theme/ThemeProvider';

jest.mock('expo-image', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react') as typeof import('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { View: RNView } = require('react-native') as typeof import('react-native');
  return {
    Image: ({
      testID,
      onLoad,
      onLoadEnd,
      accessibilityLabel,
    }: {
      testID?: string;
      onLoad?: () => void;
      onLoadEnd?: () => void;
      accessibilityLabel?: string;
    }) => {
      React.useEffect(() => {
        onLoad?.();
        onLoadEnd?.();
      }, [onLoad, onLoadEnd]);
      return React.createElement(RNView, { testID, accessibilityLabel });
    },
  };
});

jest.mock('expo-linear-gradient', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react') as typeof import('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { View: RNView } = require('react-native') as typeof import('react-native');
  return {
    LinearGradient: ({
      testID,
      children,
      style,
    }: {
      testID?: string;
      children?: React.ReactNode;
      style?: object;
    }) => React.createElement(RNView, { testID, style }, children),
  };
});

function renderPhoto(props: React.ComponentProps<typeof RecipePhoto>) {
  return render(
    <AppThemeProvider>
      <RecipePhoto {...props} />
    </AppThemeProvider>,
  );
}

describe('RecipePhoto', () => {
  it('renders an editorial yolk-and-chick placeholder when there is no photo', () => {
    renderPhoto({ uri: null, variant: 'hero', testID: 'photo' });
    expect(screen.getByTestId('photo-placeholder')).toBeTruthy();
    expect(screen.queryByTestId('photo-image')).toBeNull();
  });

  it('renders the image with cover framing for card and hero variants', () => {
    renderPhoto({
      uri: 'https://cdn.example.com/pasta.jpg',
      variant: 'hero',
      title: 'Lemon pasta',
      testID: 'photo',
    });
    expect(screen.getByTestId('photo-image')).toBeTruthy();
    expect(screen.getByTestId('photo-scrim')).toBeTruthy();
  });

  it('exposes add/replace photo actions when editable', () => {
    const onPick = jest.fn();
    renderPhoto({
      uri: null,
      variant: 'preview',
      editable: true,
      onPickPhoto: onPick,
      testID: 'photo',
    });
    fireEvent.press(screen.getByTestId('photo-pick'));
    expect(onPick).toHaveBeenCalled();
  });

  it('shows replace affordance when a photo already exists', () => {
    const onPick = jest.fn();
    renderPhoto({
      uri: 'file:///documents/recipe-images/a.jpg',
      variant: 'preview',
      editable: true,
      onPickPhoto: onPick,
      testID: 'photo',
    });
    expect(screen.getByTestId('photo-pick').props.accessibilityLabel).toMatch(/replace/i);
  });
});
