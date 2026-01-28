
import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Icon } from './icons';
import { generateImages } from '../services/geminiService';
import type { SourceImage, CropToEditState, ModelConfig } from '../types';

// --- Helper Components ---

const Section: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
    <div className="bg-[var(--bg-surface-1)] backdrop-blur-lg border border-[var(--border-1)] shadow-2xl shadow-[var(--shadow-color)] p-6 rounded-xl h-full flex flex-col">
        <h2 className="text-lg font-semibold text-[var(--text-primary)] mb-4 flex-shrink-0">{title}</h2>
        <div className="flex-grow flex flex-col relative">
            {children}
        </div>
    </div>
);

const ImageUpload: React.FC<{
    sourceImage: SourceImage | null;
    onImageUpload: (image: SourceImage) => void;
    onRemove: () => void;
}> = ({ sourceImage, onImageUpload, onRemove }) => {
    const fileInputRef = React.useRef<HTMLInputElement>(null);
    const [isDraggingOver, setIsDraggingOver] = useState(false);

    const processFile = (file: File) => {
        if (file && file.type.startsWith('image/')) {
            const reader = new FileReader();
            reader.onload = (e) => {
                const base64 = (e.target?.result as string).split(',')[1];
                if (base64) {
                    onImageUpload({ base64, mimeType: file.type });
                }
            };
            reader.readAsDataURL(file);
        } else {
            alert('Vui lòng tải lên một tệp ảnh hợp lệ (PNG, JPG, WEBP).');
        }
    };

    const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (file) processFile(file);
    };
    const handleDragOver = (event: React.DragEvent<HTMLDivElement>) => { event.preventDefault(); event.stopPropagation(); setIsDraggingOver(true); };
    const handleDragLeave = (event: React.DragEvent<HTMLDivElement>) => { event.preventDefault(); event.stopPropagation(); setIsDraggingOver(false); };
    const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
        event.preventDefault();
        event.stopPropagation();
        setIsDraggingOver(false);
        const file = event.dataTransfer.files?.[0];
        if (file) processFile(file);
    };
    const handleRemove = (e: React.MouseEvent) => { e.stopPropagation(); onRemove(); };

    return (
        <div className="h-full min-h-[200px]">
            <div
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                className={`relative group border-2 border-dashed rounded-lg p-4 flex items-center justify-center h-full transition-colors cursor-pointer ${isDraggingOver ? 'border-[var(--border-interactive)] bg-[var(--bg-surface-2)]' : 'border-[var(--border-2)]'}`}
                onClick={() => !sourceImage && fileInputRef.current?.click()}
            >
                {sourceImage ? (
                    <div className="w-full h-full flex items-center justify-center bg-black/20 rounded">
                        <p className="text-sm text-[var(--text-success)] flex items-center gap-2 bg-black/60 px-3 py-2 rounded-full backdrop-blur-sm">
                            <Icon name="check-circle" className="w-5 h-5" />
                            Đã tải ảnh lên
                        </p>
                        <button onClick={handleRemove} className="absolute top-2 right-2 bg-black/50 rounded-full text-white hover:bg-black/80 p-1 transition-colors z-10" title="Xóa ảnh">
                            <Icon name="x-circle" className="w-6 h-6" />
                        </button>
                    </div>
                ) : (
                    <div className="text-center text-[var(--text-secondary)] pointer-events-none">
                        <Icon name="photo" className="w-12 h-12 mx-auto mb-2 opacity-50" />
                        <p>Nhấp hoặc kéo tệp vào đây</p>
                        <p className="text-xs text-[var(--text-tertiary)]">PNG, JPG, WEBP</p>
                    </div>
                )}
            </div>
            <input type="file" ref={fileInputRef} onChange={handleFileChange} className="hidden" accept="image/png, image/jpeg, image/webp" />
        </div>
    );
};

const ImageViewerModal: React.FC<{ imageUrl: string; onClose: () => void; }> = ({ imageUrl, onClose }) => {
    return (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-4" onClick={onClose}>
            <div className="bg-[var(--bg-surface-4)]/80 backdrop-blur-lg border border-[var(--border-1)] rounded-xl shadow-2xl max-w-5xl w-full max-h-[90vh] flex flex-col relative" onClick={(e) => e.stopPropagation()}>
                <button onClick={onClose} className="absolute -top-4 -right-4 bg-[var(--bg-interactive)] text-white rounded-full p-2 hover:bg-[var(--bg-interactive-hover)] transition-transform duration-200 hover:scale-110 z-10" aria-label="Đóng"><Icon name="x-mark" className="w-6 h-6" /></button>
                <div className="p-2 flex-grow overflow-auto flex items-center justify-center">
                    <img src={imageUrl} alt="Fullscreen view" className="max-w-full max-h-full object-contain rounded-md" />
                </div>
            </div>
        </div>
    );
};

const ImageCompareSlider: React.FC<{ beforeImage: string | null; afterImage: string; }> = ({ beforeImage, afterImage }) => {
    const [sliderPosition, setSliderPosition] = useState(50);
    const containerRef = useRef<HTMLDivElement>(null);
    const isDragging = useRef(false);

    const handleMove = useCallback((clientX: number) => {
        if (!containerRef.current) return;
        const rect = containerRef.current.getBoundingClientRect();
        const x = Math.max(0, Math.min(clientX - rect.left, rect.width));
        const percent = (x / rect.width) * 100;
        setSliderPosition(percent);
    }, []);

    const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => { isDragging.current = true; (e.target as HTMLElement).setPointerCapture(e.pointerId); };
    const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => { if (isDragging.current) handleMove(e.clientX); };
    const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => { isDragging.current = false; (e.target as HTMLElement).releasePointerCapture(e.pointerId); };

    if (!beforeImage) return <img src={afterImage} alt="Result" className="max-w-full max-h-full object-contain rounded-md" />;

    return (
        <div ref={containerRef} className="relative w-full h-full select-none overflow-hidden rounded-md cursor-ew-resize group/slider" onPointerDown={handlePointerDown} onPointerMove={handlePointerMove} onPointerUp={handlePointerUp}>
            <img src={beforeImage} alt="Before" className="absolute inset-0 w-full h-full object-contain pointer-events-none" draggable={false} />
            <div className="absolute inset-0 w-full h-full overflow-hidden pointer-events-none" style={{ clipPath: `inset(0 ${100 - sliderPosition}% 0 0)` }}>
                <img src={afterImage} alt="After" className="absolute inset-0 w-full h-full object-contain pointer-events-none" draggable={false} />
            </div>
            <div className="absolute top-0 bottom-0 w-1 bg-white/50 pointer-events-none z-10" style={{ left: `calc(${sliderPosition}% - 0.5px)` }}></div>
            <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-10 h-10 bg-[var(--bg-surface-4)]/80 backdrop-blur-sm border-2 border-white/50 rounded-full flex items-center justify-center text-white pointer-events-none shadow-lg transition-transform group-hover/slider:scale-110 z-10" style={{ left: `${sliderPosition}%` }}><Icon name="arrows-right-left" className="w-5 h-5" /></div>
        </div>
    );
};

// --- Advanced Selection Canvas Component ---

interface Rect {
    x: number;
    y: number;
    width: number;
    height: number;
}

interface SelectionCanvasProps {
    sourceImage: SourceImage;
    initialSelection?: Rect | null;
    onSelectionChange: (selection: Rect | null, previewDataUrl: string | null) => void;
}

type InteractionMode = 'none' | 'creating' | 'moving' | 'resizing';
type ResizeHandle = 'nw' | 'ne' | 'sw' | 'se' | 'n' | 's' | 'w' | 'e';

const SelectionCanvas: React.FC<SelectionCanvasProps> = ({ sourceImage, initialSelection, onSelectionChange }) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const imgRef = useRef<HTMLImageElement>(null);
    
    // Selection is stored in NATURAL image coordinates
    const [selection, setSelection] = useState<Rect | null>(initialSelection || null);
    
    // Temporary state for interaction
    const [interactionMode, setInteractionMode] = useState<InteractionMode>('none');
    const [dragStart, setDragStart] = useState<{ x: number, y: number } | null>(null);
    const [initialRect, setInitialRect] = useState<Rect | null>(null);
    const [activeHandle, setActiveHandle] = useState<ResizeHandle | null>(null);

    // Sync initial selection if provided externally (e.g. re-opening modal)
    useEffect(() => {
        if (initialSelection) {
            setSelection(initialSelection);
        }
    }, [initialSelection]);

    // Helper: Get mouse position relative to the IMAGE (Natural coordinates)
    const getNaturalCoords = (e: React.MouseEvent | React.TouchEvent): { x: number, y: number } | null => {
        if (!imgRef.current) return null;
        const rect = imgRef.current.getBoundingClientRect();
        
        let clientX, clientY;
        if ('touches' in e) {
            clientX = e.touches[0].clientX;
            clientY = e.touches[0].clientY;
        } else {
            clientX = (e as React.MouseEvent).clientX;
            clientY = (e as React.MouseEvent).clientY;
        }

        const displayX = clientX - rect.left;
        const displayY = clientY - rect.top;

        // Calculate scale factor
        const scaleX = imgRef.current.naturalWidth / imgRef.current.offsetWidth;
        const scaleY = imgRef.current.naturalHeight / imgRef.current.offsetHeight;

        return {
            x: displayX * scaleX,
            y: displayY * scaleY
        };
    };

    // Helper: Convert natural rect to display CSS styles
    const getDisplayStyles = (rect: Rect) => {
        if (!imgRef.current) return {};
        const scaleX = imgRef.current.offsetWidth / imgRef.current.naturalWidth;
        const scaleY = imgRef.current.offsetHeight / imgRef.current.naturalHeight;
        return {
            left: rect.x * scaleX,
            top: rect.y * scaleY,
            width: rect.width * scaleX,
            height: rect.height * scaleY
        };
    };

    const handleMouseDown = (e: React.MouseEvent | React.TouchEvent, handle?: ResizeHandle) => {
        if(e.cancelable) e.preventDefault();
        const coords = getNaturalCoords(e);
        if (!coords || !imgRef.current) return;

        setDragStart(coords);

        if (handle) {
            setInteractionMode('resizing');
            setActiveHandle(handle);
            setInitialRect(selection);
        } else if (selection && 
                   coords.x >= selection.x && coords.x <= selection.x + selection.width &&
                   coords.y >= selection.y && coords.y <= selection.y + selection.height) {
            setInteractionMode('moving');
            setInitialRect(selection);
        } else {
            setInteractionMode('creating');
            setSelection({ x: coords.x, y: coords.y, width: 0, height: 0 });
        }
    };

    const handleMouseMove = (e: React.MouseEvent | React.TouchEvent) => {
        if (interactionMode === 'none' || !dragStart || !imgRef.current) return;
        if(e.cancelable) e.preventDefault();
        
        const current = getNaturalCoords(e);
        if (!current) return; // Mouse outside image bounds handling could be added here for clamping

        // Clamp coordinates to image bounds
        const imgW = imgRef.current.naturalWidth;
        const imgH = imgRef.current.naturalHeight;
        current.x = Math.max(0, Math.min(current.x, imgW));
        current.y = Math.max(0, Math.min(current.y, imgH));

        const dx = current.x - dragStart.x;
        const dy = current.y - dragStart.y;

        if (interactionMode === 'creating') {
            const newX = dx < 0 ? current.x : dragStart.x;
            const newY = dy < 0 ? current.y : dragStart.y;
            const newW = Math.abs(dx);
            const newH = Math.abs(dy);
            setSelection({ x: newX, y: newY, width: newW, height: newH });
        } else if (interactionMode === 'moving' && initialRect) {
            let newX = initialRect.x + dx;
            let newY = initialRect.y + dy;
            
            // Clamp moving to image bounds
            newX = Math.max(0, Math.min(newX, imgW - initialRect.width));
            newY = Math.max(0, Math.min(newY, imgH - initialRect.height));
            
            setSelection({ ...initialRect, x: newX, y: newY });
        } else if (interactionMode === 'resizing' && initialRect && activeHandle) {
            let { x, y, width, height } = initialRect;

            // Logic for each handle
            if (activeHandle.includes('w')) { // West
                const newLeft = Math.min(initialRect.x + initialRect.width, Math.max(0, initialRect.x + dx));
                width = initialRect.x + initialRect.width - newLeft;
                x = newLeft;
            }
            if (activeHandle.includes('e')) { // East
                width = Math.min(imgW - initialRect.x, Math.max(0, initialRect.width + dx));
            }
            if (activeHandle.includes('n')) { // North
                const newTop = Math.min(initialRect.y + initialRect.height, Math.max(0, initialRect.y + dy));
                height = initialRect.y + initialRect.height - newTop;
                y = newTop;
            }
            if (activeHandle.includes('s')) { // South
                height = Math.min(imgH - initialRect.y, Math.max(0, initialRect.height + dy));
            }

            setSelection({ x, y, width, height });
        }
    };

    const handleMouseUp = () => {
        if (interactionMode !== 'none') {
            if (selection && selection.width > 10 && selection.height > 10 && imgRef.current) {
                // Generate Crop Preview
                const canvas = document.createElement('canvas');
                canvas.width = selection.width;
                canvas.height = selection.height;
                const ctx = canvas.getContext('2d');
                if (ctx) {
                    ctx.drawImage(
                        imgRef.current,
                        selection.x, selection.y, selection.width, selection.height,
                        0, 0, selection.width, selection.height
                    );
                    onSelectionChange(selection, canvas.toDataURL());
                }
            } else {
                onSelectionChange(null, null);
                setSelection(null);
            }
        }
        setInteractionMode('none');
        setDragStart(null);
        setInitialRect(null);
        setActiveHandle(null);
    };

    const renderHandles = () => {
        if (!selection) return null;
        const handles: ResizeHandle[] = ['nw', 'ne', 'sw', 'se', 'n', 's', 'w', 'e'];
        const cursorMap: Record<string, string> = {
            nw: 'nwse-resize', ne: 'nesw-resize', sw: 'nesw-resize', se: 'nwse-resize',
            n: 'ns-resize', s: 'ns-resize', w: 'ew-resize', e: 'ew-resize'
        };

        return handles.map(h => {
            let style: React.CSSProperties = { position: 'absolute', width: '12px', height: '12px', background: 'white', border: '1px solid #4f46e5', borderRadius: '50%', zIndex: 20, cursor: cursorMap[h] };
            // Position logic relative to the selection div (which is already positioned)
            if (h.includes('n')) style.top = '-6px';
            if (h.includes('s')) style.bottom = '-6px';
            if (h.includes('w')) style.left = '-6px';
            if (h.includes('e')) style.right = '-6px';
            if (!h.includes('n') && !h.includes('s')) style.top = 'calc(50% - 6px)';
            if (!h.includes('w') && !h.includes('e')) style.left = 'calc(50% - 6px)';

            return (
                <div
                    key={h}
                    style={style}
                    onMouseDown={(e) => { e.stopPropagation(); handleMouseDown(e, h); }}
                    onTouchStart={(e) => { e.stopPropagation(); handleMouseDown(e, h); }}
                />
            );
        });
    };

    return (
        <div 
            ref={containerRef} 
            className="relative w-full h-full overflow-auto rounded-lg select-none touch-none bg-black/5 custom-scrollbar flex"
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseUp}
            onTouchMove={handleMouseMove}
            onTouchEnd={handleMouseUp}
        >
            <div className="relative m-auto inline-block">
                <img 
                    ref={imgRef}
                    src={`data:${sourceImage.mimeType};base64,${sourceImage.base64}`} 
                    alt="Source" 
                    className="block max-w-full h-auto pointer-events-none select-none" 
                    draggable={false}
                    onLoad={() => {
                        // Trigger a re-render to calculate correct display styles if selection exists
                        if (selection) setSelection({...selection});
                    }}
                />
                
                {/* Creating Layer - Catch clicks outside selection */}
                <div 
                    className="absolute inset-0 cursor-crosshair"
                    onMouseDown={(e) => handleMouseDown(e)}
                    onTouchStart={(e) => handleMouseDown(e)}
                />

                {selection && (
                    <div
                        className="absolute border-2 border-[var(--border-accent)] bg-[var(--bg-interactive)]/10 cursor-move shadow-[0_0_0_9999px_rgba(0,0,0,0.5)]"
                        style={getDisplayStyles(selection)}
                        onMouseDown={(e) => handleMouseDown(e)}
                        onTouchStart={(e) => handleMouseDown(e)}
                    >
                        {renderHandles()}
                        {/* Size Indicator */}
                        <div className="absolute -top-7 left-0 bg-[var(--bg-interactive)] text-white text-[10px] font-bold px-2 py-1 rounded shadow-sm whitespace-nowrap pointer-events-none">
                            {Math.round(selection.width)} x {Math.round(selection.height)} px
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

// --- Zoom Selection Modal ---

const ZoomSelectionModal: React.FC<{
    sourceImage: SourceImage;
    selection: Rect | null;
    onClose: () => void;
    onConfirm: (selection: Rect | null, preview: string | null) => void;
}> = ({ sourceImage, selection, onClose, onConfirm }) => {
    const [localSelection, setLocalSelection] = useState<Rect | null>(selection);
    const [localPreview, setLocalPreview] = useState<string | null>(null);

    const handleSelectionChange = (sel: Rect | null, preview: string | null) => {
        setLocalSelection(sel);
        setLocalPreview(preview);
    };

    const handleSave = () => {
        onConfirm(localSelection, localPreview);
        onClose();
    };

    return (
        <div className="fixed inset-0 bg-black/90 backdrop-blur-sm flex flex-col z-50">
            <div className="flex justify-between items-center p-4 bg-[var(--bg-surface-4)] border-b border-[var(--border-1)]">
                <h3 className="text-lg font-bold text-white">Chế Độ Chọn Chi Tiết</h3>
                <div className="flex gap-3">
                    <button onClick={onClose} className="px-4 py-2 rounded-lg text-sm font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-surface-3)]">
                        Hủy
                    </button>
                    <button 
                        onClick={handleSave} 
                        className="px-4 py-2 rounded-lg text-sm font-bold bg-[var(--bg-interactive)] text-white hover:bg-[var(--bg-interactive-hover)] shadow-lg flex items-center gap-2"
                    >
                        <Icon name="check-circle" className="w-4 h-4"/> Xác Nhận Vùng Chọn
                    </button>
                </div>
            </div>
            <div className="flex-grow p-4 overflow-hidden flex items-center justify-center">
                {/* Pass a prop to allow max-height to be larger in modal */}
                <div className="h-full w-full flex items-center justify-center">
                     <SelectionCanvas 
                        sourceImage={sourceImage} 
                        initialSelection={localSelection} 
                        onSelectionChange={handleSelectionChange} 
                    />
                </div>
            </div>
            <div className="p-2 text-center text-[var(--text-tertiary)] text-xs bg-[var(--bg-surface-4)]">
                Sử dụng chuột để khoanh vùng. Kéo các điểm tròn để thay đổi kích thước. Kéo vùng chọn để di chuyển.
            </div>
        </div>
    );
};

// --- Main Component ---

interface CropToEditTabProps {
    state: CropToEditState;
    setState: React.Dispatch<React.SetStateAction<CropToEditState>>;
    onGenerationComplete?: (prompt: string, resultImage: string) => void;
    onCreateVideoRequest: (imageUrl: string) => void;
    modelConfig?: ModelConfig;
    onAdjustRequest: (imageUrl: string) => void;
}

export const CropToEditTab: React.FC<CropToEditTabProps> = ({ state, setState, onGenerationComplete, onCreateVideoRequest, modelConfig, onAdjustRequest }) => {
    const { sourceImage, selection, prompt, resultImage, isLoading, croppedPreview } = state;
    const [fullscreenImage, setFullscreenImage] = useState<string | null>(null);
    const [isZoomModalOpen, setIsZoomModalOpen] = useState(false);

    const handleSelectionChange = (newSelection: Rect | null, preview: string | null) => {
        // Note: newSelection is in Natural Coordinates
        setState(prev => ({ ...prev, selection: newSelection, croppedPreview: preview }));
    };

    const handleGenerate = async () => {
        if (!sourceImage || !selection || !croppedPreview || !prompt) {
            alert("Vui lòng chọn vùng cần sửa và nhập mô tả.");
            return;
        }

        setState(prev => ({ ...prev, isLoading: true, resultImage: null }));

        try {
            // 1. Prepare the cropped source image
            const cropSource: SourceImage = {
                base64: croppedPreview.split(',')[1],
                mimeType: croppedPreview.match(/data:(image\/[a-z]+);/)?.[1] || 'image/png',
            };

            // 2. Send to Gemini (Image-to-Image on the crop)
            // We try to match the aspect ratio of the selection to minimize distortion/padding from Gemini
            // Calculate ratio
            const ratio = selection.width / selection.height;
            let targetAspectRatio = '1:1';
            if (ratio > 1.5) targetAspectRatio = '16:9';
            else if (ratio < 0.7) targetAspectRatio = '9:16';
            else if (ratio > 1.1) targetAspectRatio = '4:3';
            else if (ratio < 0.9) targetAspectRatio = '3:4';

            const generatedResults = await generateImages(
                cropSource, 
                prompt, 
                'exterior', 
                1, 
                targetAspectRatio, 
                null, 
                false, 
                true, // useRawPrompt
                false,
                modelConfig
            );

            if (!generatedResults || generatedResults.length === 0) {
                throw new Error("AI did not return an image.");
            }

            const generatedCropUrl = generatedResults[0];

            // 3. Stitching: Merge generated crop back into original image
            // IMPORTANT: We pass the 'selection' which is in NATURAL coordinates.
            const finalImage = await stitchImage(sourceImage, generatedCropUrl, selection);
            
            setState(prev => ({ ...prev, resultImage: finalImage }));
            if (onGenerationComplete) {
                onGenerationComplete(prompt, finalImage);
            }

        } catch (error) {
            console.error("Crop to edit failed:", error);
            alert(`Lỗi: ${error instanceof Error ? error.message : String(error)}`);
        } finally {
            setState(prev => ({ ...prev, isLoading: false }));
        }
    };

    // Stitching Logic - Uses Natural Coordinates for Precision
    const stitchImage = (original: SourceImage, patchUrl: string, rect: Rect): Promise<string> => {
        return new Promise((resolve, reject) => {
            const canvas = document.createElement('canvas');
            const ctx = canvas.getContext('2d');
            if (!ctx) return reject("Cannot create canvas context");

            const imgOriginal = new Image();
            const imgPatch = new Image();

            imgOriginal.onload = () => {
                // Set canvas to FULL NATURAL resolution
                canvas.width = imgOriginal.width;
                canvas.height = imgOriginal.height;
                
                // Draw original background
                ctx.drawImage(imgOriginal, 0, 0);

                imgPatch.onload = () => {
                    // Draw patch directly into the natural coordinates
                    // This ensures exact pixel placement regardless of display scaling
                    ctx.drawImage(imgPatch, rect.x, rect.y, rect.width, rect.height);
                    resolve(canvas.toDataURL(original.mimeType));
                };
                imgPatch.onerror = reject;
                imgPatch.src = patchUrl;
            };
            imgOriginal.onerror = reject;
            imgOriginal.src = `data:${original.mimeType};base64,${original.base64}`;
        });
    };

    return (
        <>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Left Column: Input & Controls */}
                <div className="lg:col-span-1 flex flex-col gap-6">
                    <Section title="1. Chọn Vùng & Mô Tả">
                        <div className="flex flex-col h-full gap-4">
                            {!sourceImage ? (
                                <ImageUpload 
                                    sourceImage={null} 
                                    onImageUpload={(img) => setState(prev => ({ ...prev, sourceImage: img, selection: null, resultImage: null, croppedPreview: null }))} 
                                    onRemove={() => {}}
                                />
                            ) : (
                                <div className="flex-grow flex flex-col gap-4">
                                    {/* Selection Controls Header */}
                                    <div className="flex justify-between items-center flex-shrink-0">
                                        <p className="text-xs text-[var(--text-secondary)] flex items-center gap-2">
                                            <Icon name="cursor-arrow-rays" className="w-4 h-4" />
                                            Khoanh vùng cần sửa.
                                        </p>
                                        <div className="flex gap-2">
                                            <button 
                                                onClick={() => setIsZoomModalOpen(true)}
                                                className="text-xs bg-[var(--bg-interactive)] text-white px-3 py-1.5 rounded-md hover:bg-[var(--bg-interactive-hover)] flex items-center gap-1 shadow-md transition-transform hover:scale-105"
                                            >
                                                <Icon name="magnifying-glass-plus" className="w-4 h-4" /> Phóng To Để Chọn
                                            </button>
                                            <button 
                                                onClick={() => setState(prev => ({ ...prev, sourceImage: null, selection: null, resultImage: null, croppedPreview: null }))}
                                                className="text-xs bg-[var(--bg-surface-3)] text-[var(--text-primary)] px-3 py-1.5 rounded-md hover:bg-[var(--bg-surface-4)] border border-[var(--border-2)]"
                                            >
                                                Ảnh Khác
                                            </button>
                                        </div>
                                    </div>
                                    
                                    {/* Canvas Area - Flexible Height */}
                                    <div className="relative flex-grow bg-black/10 rounded-lg border border-[var(--border-1)] p-4 flex items-center justify-center overflow-hidden min-h-[300px]">
                                        <SelectionCanvas 
                                            sourceImage={sourceImage} 
                                            initialSelection={selection} 
                                            onSelectionChange={handleSelectionChange} 
                                        />
                                    </div>

                                    {/* Prompt Area */}
                                    <div className="flex flex-col gap-2 mt-auto pt-2 border-t border-[var(--border-1)]">
                                        <div className="flex gap-4">
                                            {/* Thumbnail Preview */}
                                            <div className="w-24 h-24 flex-shrink-0 bg-[var(--bg-surface-2)] rounded-lg p-1 border border-[var(--border-2)] flex items-center justify-center relative overflow-hidden">
                                                {croppedPreview ? (
                                                    <img src={croppedPreview} alt="Crop" className="max-w-full max-h-full object-contain rounded" />
                                                ) : (
                                                    <Icon name="arrow-uturn-left" className="w-6 h-6 text-[var(--text-tertiary)] opacity-50" />
                                                )}
                                            </div>
                                            
                                            {/* Text Area */}
                                            <div className="flex-grow flex flex-col gap-2">
                                                <textarea
                                                    value={prompt}
                                                    onChange={(e) => setState(prev => ({ ...prev, prompt: e.target.value }))}
                                                    placeholder="Mô tả thay đổi (ví dụ: Thêm cây, đổi màu cửa...)"
                                                    className="w-full bg-[var(--bg-surface-3)] p-2 rounded-md flex-grow resize-none text-sm focus:ring-2 focus:ring-[var(--ring-focus)] focus:outline-none min-h-[60px]"
                                                />
                                                <button
                                                    onClick={handleGenerate}
                                                    disabled={isLoading || !selection || !prompt}
                                                    className="w-full bg-[var(--bg-interactive)] hover:bg-[var(--bg-interactive-hover)] text-[var(--text-interactive)] font-bold py-2 px-4 rounded-lg transition-all shadow-lg hover:shadow-xl flex items-center justify-center gap-2 disabled:bg-[var(--bg-disabled)] disabled:cursor-not-allowed transform hover:scale-[1.02]"
                                                >
                                                    <Icon name="sparkles" className="w-5 h-5" />
                                                    {isLoading ? 'Đang Xử Lý...' : 'Thực Hiện'}
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>
                    </Section>
                </div>

                {/* Right Column: Result */}
                <div className="lg:col-span-2">
                    <Section title="2. Kết Quả">
                        <div className="w-full h-full bg-black/20 rounded-lg flex items-center justify-center relative overflow-hidden min-h-[500px]">
                            {isLoading ? (
                                <div className="flex flex-col items-center justify-center text-center p-4">
                                    <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-[var(--text-accent)] shadow-[0_0_15px_rgba(255,255,255,0.3)]"></div>
                                    <p className="mt-6 font-bold text-lg text-[var(--text-primary)] tracking-wide animate-pulse">AI ĐANG SỬA CHI TIẾT...</p>
                                    <p className="text-xs text-[var(--text-tertiary)] mt-2">Đang ghép vùng chọn vào ảnh gốc...</p>
                                </div>
                            ) : resultImage ? (
                                <div className="relative group w-full h-full flex items-center justify-center bg-[var(--bg-surface-4)]">
                                    <ImageCompareSlider beforeImage={sourceImage ? `data:${sourceImage.mimeType};base64,${sourceImage.base64}` : null} afterImage={resultImage} />
                                    <div className="absolute top-2 right-2 flex flex-col gap-2 opacity-0 group-hover:opacity-100 transition-opacity duration-300 z-10">
                                        <button onClick={() => setFullscreenImage(resultImage)} className="bg-[var(--bg-surface-3)]/80 backdrop-blur-sm border border-[var(--border-2)] hover:bg-[var(--bg-interactive)] text-[var(--text-primary)] hover:text-[var(--text-interactive)] font-bold text-xs px-3 py-2 rounded-md transition-colors flex items-center gap-1.5" title="Phóng To">
                                            <Icon name="arrows-expand" className="w-4 h-4" />
                                        </button>
                                        <button onClick={() => onAdjustRequest(resultImage)} className="bg-[var(--bg-surface-3)]/80 backdrop-blur-sm border border-[var(--border-2)] hover:bg-[var(--bg-interactive)] text-[var(--text-primary)] hover:text-[var(--text-interactive)] font-bold text-xs px-3 py-2 rounded-md transition-colors flex items-center gap-1.5" title="Chỉnh màu">
                                            <Icon name="adjustments" className="w-4 h-4" />
                                        </button>
                                        <button onClick={() => onCreateVideoRequest(resultImage)} className="bg-[var(--bg-surface-3)]/80 backdrop-blur-sm border border-[var(--border-2)] hover:bg-[var(--bg-interactive)] text-[var(--text-primary)] hover:text-[var(--text-interactive)] font-bold text-xs px-3 py-2 rounded-md transition-colors flex items-center gap-1.5" title="Tạo Video">
                                            <Icon name="film" className="w-4 h-4" />
                                        </button>
                                        <a href={resultImage} download={`nbox-ai-crop-edit-${Date.now()}.png`} className="bg-[var(--bg-surface-3)]/80 backdrop-blur-sm border border-[var(--border-2)] hover:bg-[var(--bg-interactive)] text-[var(--text-primary)] hover:text-[var(--text-interactive)] font-bold text-xs px-3 py-2 rounded-md transition-colors flex items-center gap-1.5" title="Tải">
                                            <Icon name="download" className="w-4 h-4" />
                                        </a>
                                    </div>
                                </div>
                            ) : (
                                <div className="text-center text-[var(--text-tertiary)]">
                                    <Icon name="photo" className="w-20 h-20 mx-auto mb-4 opacity-30" />
                                    <p className="text-lg font-medium">Kết quả sẽ hiện ở đây (kéo thanh trượt để so sánh)</p>
                                </div>
                            )}
                        </div>
                    </Section>
                </div>
            </div>
            
            {isZoomModalOpen && sourceImage && (
                <ZoomSelectionModal 
                    sourceImage={sourceImage} 
                    selection={selection}
                    onClose={() => setIsZoomModalOpen(false)}
                    onConfirm={handleSelectionChange}
                />
            )}

            {fullscreenImage && <ImageViewerModal imageUrl={fullscreenImage} onClose={() => setFullscreenImage(null)} />}
        </>
    );
};
