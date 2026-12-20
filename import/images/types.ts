export type ImageCandidateSource = 'jsonld' | 'og' | 'twitter' | 'oembed' | 'img' | 'video_thumb';

export type ImageCandidate = {
  url: string;
  source: ImageCandidateSource;
  width?: number;
  height?: number;
  alt?: string;
};

export type ImageScoreResult = {
  score: number;
  rejected?: 'junk' | 'scheme' | 'aspect' | 'data_uri' | 'tiny';
};
