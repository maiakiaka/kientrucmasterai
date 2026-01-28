export interface RenderHistoryItem {
  id: number;
  timestamp: string;
  images: string[];
  prompt: string;
 
  renderType?: 'exterior' | 'interior' | 'floorplan' | '3d_floorplan' | 'masterplan' | 'vr360';
  snapshot?: any;
  global?: {
    numImages?: number;
    aspectRatio?: string;
    renderStyle?: string;
    floorplanRenderStyle?: string;
  };
}

export interface EditHistoryItem {
  id: number;
  timestamp: string;
  sourceImage: SourceImage;
  maskImage: SourceImage;
  prompt: string;
  resultImage: string;
}

export interface SourceImage {
  base64: string;
  mimeType: string;
}

export interface ModelConfig {
  usePro: boolean;
  resolution: '1K' | '2K' | '4K';
}

// --- VR 360 STATE ---
export interface VR360State {
  mode: 'create' | 'improve';
  sourceImage: SourceImage | null;
  prompt: string;
  resultImage: string | null;
  isLoading: boolean;
}

// --- LIFTED STATE TYPES ---

export interface ImageEditorState {
  sourceImage: SourceImage | null;
  prompt: string;
  brushSize: number;
  resultImage: string | null;
  isLoading: boolean;
  drawingHistory: string[]; // Store canvas data as data URLs for undo/redo
  maskImageForHistory: SourceImage | null;
}

export interface CropToEditState {
    sourceImage: SourceImage | null;
    selection: { x: number; y: number; width: number; height: number } | null; // Coordinates on the original image
    prompt: string;
    resultImage: string | null;
    isLoading: boolean;
    croppedPreview: string | null; // For UI display only
}

export interface NoteEditState {
    sourceImage: SourceImage | null;
    resultImage: string | null;
    isLoading: boolean;
}

export interface VirtualTourState {
  currentImage: SourceImage | null;
  undoStack: SourceImage[];
  redoStack: SourceImage[];
  isLoading: boolean;
  loadingMessage: string;
  magnitude: 15 | 30 | 45;
}

export interface ImproveRenderSubState {
    sourceImage: SourceImage | null;
    step1Image: string | null;
    step2Image: SourceImage | null;
    finalImages: string[];
    isLoading: boolean;
    loadingMessage: string;
    currentStep: number;
    isGeneratingFinal: boolean;
    customPrompt: string;
    context: string;
    lighting: string;
    roomType: string;
    roomStyle: string;
    interiorLighting: string;
    finalPrompt: string;
}

export interface ImproveRenderState {
    exterior: ImproveRenderSubState;
    interior: ImproveRenderSubState;
}

export interface MergeFurnitureState {
    roomImage: SourceImage | null;
    furnitureImage: SourceImage | null;
    prompt: string;
    resultImage: string | null;
    isLoading: boolean;
}

export interface ReplaceModelState {
    sourceImage: SourceImage | null;
    referenceImage: SourceImage | null;
    prompt: string;
    resultImage: string | null;
    isLoading: boolean;
}

export interface AddObjectState {
    sourceImage: SourceImage | null;
    referenceImage: SourceImage | null;
    prompt: string;
    resultImage: string | null;
    isLoading: boolean;
}

export interface ChangeMaterialState {
    sourceImage: SourceImage | null;
    referenceImage: SourceImage | null;
    prompt: string;
    resultImage: string | null;
    isLoading: boolean;
}

export interface UpscaleState {
    sourceImage: SourceImage | null;
    resultImage: string | null;
    isLoading: boolean;
    currentResolution: '2K' | '4K' | null;
}

// --- UTILITIES STATES ---

export interface MoodBoardState {
    sourceImage: SourceImage | null;
    results: string[];
    isLoading: boolean;
}

export interface VideoUtilityState {
    sourceImage: SourceImage | null;
    prompt: string;
    generatedVideoUrl: string | null;
    isGenerating: boolean;
    status: string;
}

export interface MapTo3DState {
    sourceImage: SourceImage | null;
    resultImage: string | null;
    isLoading: boolean;
    customPrompt: string;
}

export interface InsertBuildingState {
    siteImage: SourceImage | null;
    buildingImage: SourceImage | null;
    prompt: string;
    resultImage: string | null;
    isLoading: boolean;
}

export interface ColorizeFloorplanState {
    sourceImage: SourceImage | null;
    results: string[];
    selectedStyle: string;
    isLoading: boolean;
    customPrompt: string;
}

export interface GeneratedPerspectivePrompts {
  trungCanh: string[];
  canCanh: string[];
  noiThat: string[];
}

export interface PerspectiveSyncState {
  sourceImage: SourceImage | null;
  generatedPrompts: GeneratedPerspectivePrompts | null;
  isLoadingPrompts: boolean;
  generatedImages: Record<string, string[]>;
  isLoadingImages: Record<string, boolean>;
}

export interface CharacterSyncState {
    sceneImages: SourceImage[];
    characterImage: SourceImage | null;
    characterPrompt: string;
    characterInputMethod: 'upload' | 'prompt';
    results: Record<number, string>; // key: scene image index, value: result image url
    isLoading: boolean;
    statusMessage: string;
    isGeneratingCharacter: boolean;
    scenePrompts: Record<number, string>; // key: scene image index, value: custom prompt for that scene
}

export interface StoryboardSyncState {
    environmentImage: SourceImage | null;
    characterImage: SourceImage | null;
    gridResult: string | null;
    numberedGridResult: string | null;
    extractedPanel: string | null;
    isLoading: boolean;
    statusMessage: string;
    selectedPanelIndex: number;
    currentStep: number;
}

export interface Scene4x4SyncState {
    sourceImage: SourceImage | null;
    gridResult: string | null;
    numberedGridResult: string | null;
    extractedPanel: string | null;
    isLoading: boolean;
    statusMessage: string;
    selectedPanelIndex: number;
    currentStep: number;
}

export interface UtilitiesState {
    moodBoard: MoodBoardState;
    video: VideoUtilityState;
    mapTo3D: MapTo3DState;
    insertBuilding: InsertBuildingState;
    characterSync: CharacterSyncState;
    virtualTour: VirtualTourState;
    colorizeFloorplan: ColorizeFloorplanState;
    storyboardSync: StoryboardSyncState;
    scene4x4Sync: Scene4x4SyncState;
}

// --- CANVAS (ARCHITECTURAL BOARD) TYPES ---

export type ArchAssetType = 'board' | 'overall' | 'layout' | 'interior_moodboard' | 'layout_2';

export interface ArchAsset {
    id: string;
    type: ArchAssetType;
    imageUrl: string;
    timestamp: number;
}

export interface CanvasState {
    sourceImage: SourceImage | null;
    generatedAssets: ArchAsset[];
    isGenerating: Record<ArchAssetType, boolean>;
    selectedStyle: string;
}
