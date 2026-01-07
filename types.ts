export interface ShotConfig {
  id: number;
  type: string;
  customPrompt?: string;
}

export interface GeneratedShot {
  id: number;
  descriptionEn: string;
  descriptionCn: string;
}

export interface GenerationResult {
  sceneDescriptionEn: string;
  sceneDescriptionCn: string;
  shots: GeneratedShot[];
}

export enum Language {
  EN = 'EN',
  CN = 'CN'
}

export interface FileWithPreview extends File {
  preview: string;
}