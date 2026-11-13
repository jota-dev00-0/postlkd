export interface Readme {
  documentation: string;
}

export interface Chunk {
  text: string;
  metadata: {
    source: string;
  };
}
