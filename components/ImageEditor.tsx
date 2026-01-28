
import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Icon } from './icons';
import { editImage } from '../services/geminiService';
import type { SourceImage, EditHistoryItem, ImageEditorState, ModelConfig } from '../types';

const dataUrlToSourceImage = (dataUrl: string): SourceImage | null => {
    const match = dataUrl.match(/^data:(image\/[a-z]+);base64,(.+)$/);
    if (match && match[1] && match[2]) {
        return { mimeType: match[1], base64: match[2] };
    }
    return null;
}

const ImageViewerModal: React.FC<{ imageUrl: string; onClose: () => void; }> = ({ imageUrl, onClose }) => {
  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-4" onClick={onClose}>
      <div className="bg-[var(--bg-surface-4)]/80 backdrop-blur-lg border border-[var(--border-1)] rounded-xl shadow-2xl max-w-5xl w-full max-h-[90vh] flex flex-col relative" onClick={(e) => e.stopPropagation()}>
        <button
          onClick={onClose}
          className="absolute -top-4 -right-4 bg-[var(--bg-interactive)] text-white rounded-full p-2 hover:bg-[var(--bg-interactive-hover)] transition-transform duration-200 hover:scale-110 z-10"
          aria-label="Đóng"
        >
          <Icon name="x-mark" className="w-6 h-6" />
        </button>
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

    const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
        isDragging.current = true;
        (e.target as HTMLElement).setPointerCapture(e.pointerId);
    };

    const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
        if (isDragging.current) {
            handleMove(e.clientX);
        }
    };

    const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
        isDragging.current = false;
        (e.target as HTMLElement).releasePointerCapture(e.pointerId);
    };

    if (!beforeImage) {
        return <img src={afterImage} alt="Result" className="max-w-full max-h-full object-contain rounded-md" />;
    }

    return (
        <div
            ref={containerRef}
            className="relative w-full h-full select-none overflow-hidden rounded-md cursor-ew-resize group/slider"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
        >
            <img
                src={beforeImage}
                alt="Before"
                className="absolute inset-0 w-full h-full object-contain pointer-events-none"
                draggable={false}
            />
            <div
                className="absolute inset-0 w-full h-full overflow-hidden pointer-events-none"
                style={{ clipPath: `inset(0 ${100 - sliderPosition}% 0 0)` }}
            >
                <img
                    src={afterImage}
                    alt="After"
                    className="absolute inset-0 w-full h-full object-contain pointer-events-none"
                    draggable={false}
                />
            </div>
            <div
                className="absolute top-0 bottom-0 w-1 bg-white/50 pointer-events-none z-10"
                style={{ left: `calc(${sliderPosition}% - 0.5px)` }}
            ></div>
            <div
                className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-10 h-10 bg-[var(--bg-surface-4)]/80 backdrop-blur-sm border-2 border-white/50 rounded-full flex items-center justify-center text-white pointer-events-none shadow-lg transition-transform group-hover/slider:scale-110 z-10"
                style={{ left: `${sliderPosition}%` }}
            >
                <Icon name="arrows-right-left" className="w-5 h-5" />
            </div>

            <div className="absolute top-2 left-2 bg-black/60 text-white text-xs font-semibold px-2 py-1 rounded-md pointer-events-none z-10">
                Ảnh Gốc
            </div>
            <div className="absolute top-2 right-2 bg-black/60 text-white text-xs font-semibold px-2 py-1 rounded-md pointer-events-none z-10"
                 style={{ opacity: sliderPosition > 60 ? 1 : 0, transition: 'opacity 0.2s' }}
            >
                Kết Quả
            </div>
        </div>
    );
};

// A self-contained modal component for a focused, zoomed-in editing experience.
const ZoomEditorModal: React.FC<{
    image: SourceImage;
    initialDrawingDataUrl: string | null;
    onClose: () => void;
    onSave: (finalDrawingDataUrl: string) => void;
}> = ({ image, initialDrawingDataUrl, onClose, onSave }) => {
    const [brushSize, setBrushSize] = useState(40);
    const [isDrawing, setIsDrawing] = useState(false);
    const [localHistory, setLocalHistory] = useState<string[]>([]);
    
    const imageCanvasRef = useRef<HTMLCanvasElement>(null);
    const drawingCanvasRef = useRef<HTMLCanvasElement>(null);
    const containerRef = useRef<HTMLDivElement>(null);

    // Draw the main image and initial mask onto the modal's canvases
    useEffect(() => {
        const imageEl = new Image();
        imageEl.src = `data:${image.mimeType};base64,${image.base64}`;
        imageEl.onload = () => {
            [imageCanvasRef, drawingCanvasRef].forEach(ref => {
                if (ref.current) {
                    ref.current.width = imageEl.width;
                    ref.current.height = imageEl.height;
                }
            });
            const imgCtx = imageCanvasRef.current?.getContext('2d');
            imgCtx?.drawImage(imageEl, 0, 0);

            if (initialDrawingDataUrl) {
                const drawCtx = drawingCanvasRef.current?.getContext('2d');
                const initialDrawingImg = new Image();
                initialDrawingImg.src = initialDrawingDataUrl;
                initialDrawingImg.onload = () => {
                    drawCtx?.drawImage(initialDrawingImg, 0, 0);
                    setLocalHistory([initialDrawingDataUrl]);
                }
            }
        };
    }, [image, initialDrawingDataUrl]);
    
    const getMousePos = (canvas: HTMLCanvasElement, evt: React.MouseEvent) => {
        const rect = canvas.getBoundingClientRect();
        return {
            x: (evt.clientX - rect.left) * (canvas.width / rect.width),
            y: (evt.clientY - rect.top) * (canvas.height / rect.height)
        };
    };

    const startDrawing = (e: React.MouseEvent) => {
        setIsDrawing(true);
        const pos = getMousePos(drawingCanvasRef.current!, e);
        const ctx = drawingCanvasRef.current?.getContext('2d');
        if (!ctx) return;
        ctx.beginPath();
        ctx.moveTo(pos.x, pos.y);
    };

    const draw = (e: React.MouseEvent) => {
        if (!isDrawing) return;
        const pos = getMousePos(drawingCanvasRef.current!, e);
        const ctx = drawingCanvasRef.current?.getContext('2d');
        if (!ctx) return;
        ctx.lineTo(pos.x, pos.y);
        ctx.strokeStyle = `rgba(236, 72, 153, 0.7)`;
        ctx.lineWidth = brushSize;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.stroke();
    };

    const stopDrawing = () => {
        const canvas = drawingCanvasRef.current;
        const ctx = canvas?.getContext('2d');
        if (canvas && ctx) {
            ctx.closePath();
            setLocalHistory(prev => [...prev, canvas.toDataURL()]);
        }
        setIsDrawing(false);
    };
    
    const handleUndo = () => {
        if (localHistory.length === 0) return;
        const newHistory = localHistory.slice(0, -1);
        setLocalHistory(newHistory);
        const canvas = drawingCanvasRef.current;
        const ctx = canvas?.getContext('2d');
        if (canvas && ctx) {
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            if (newHistory.length > 0) {
                 const lastImg = new Image();
                 lastImg.src = newHistory[newHistory.length-1];
                 lastImg.onload = () => ctx.drawImage(lastImg, 0, 0);
            }
        }
    };

    const handleSave = () => {
        const canvas = drawingCanvasRef.current;
        if(canvas) {
            onSave(canvas.toDataURL());
        }
    }

    return (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex flex-col items-center justify-center z-50 p-4" onClick={onClose}>
            <div className="bg-[var(--bg-surface-4)]/90 border border-[var(--border-1)] rounded-xl shadow-2xl w-full h-full flex flex-col relative" onClick={e => e.stopPropagation()}>
                {/* Header Controls */}
                <div className="flex-shrink-0 p-3 bg-[var(--bg-surface-3)]/50 border-b border-[var(--border-1)] flex items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                        <label className="flex items-center gap-2 text-sm text-[var(--text-primary)]">
                           <Icon name="brush" className="w-5 h-5"/> Cỡ Bút:
                           <input
                                type="range"
                                min="5" max="150"
                                value={brushSize}
                                onChange={(e) => setBrushSize(Number(e.target.value))}
                                className="w-32 accent-indigo-500"
                            />
                            <span>{brushSize}px</span>
                        </label>
                        <button onClick={handleUndo} disabled={localHistory.length === 0} className="flex items-center gap-1.5 px-3 py-1.5 text-sm font-semibold text-[var(--text-interactive)] bg-[var(--bg-surface-3)] hover:bg-[var(--bg-surface-2)] rounded-md transition disabled:opacity-50 disabled:cursor-not-allowed">
                            <Icon name="arrow-uturn-left" className="w-4 h-4"/> Hoàn Tác
                        </button>
                    </div>
                     <button onClick={handleSave} className="px-4 py-1.5 text-sm font-bold text-[var(--text-interactive)] bg-[var(--bg-interactive)] hover:bg-[var(--bg-interactive-hover)] rounded-md transition">
                        Lưu & Đóng
                    </button>
                </div>
                {/* Canvas Area */}
                <div ref={containerRef} className="flex-grow w-full h-full p-4 overflow-auto flex items-center justify-center">
                    <div className="relative w-max h-max">
                         <canvas ref={imageCanvasRef} className="max-w-full max-h-full object-contain block" />
                         <canvas 
                            ref={drawingCanvasRef}
                            className="absolute inset-0 w-full h-full object-contain cursor-crosshair"
                            onMouseDown={startDrawing}
                            onMouseMove={draw}
                            onMouseUp={stopDrawing}
                            onMouseLeave={stopDrawing}
                         />
                    </div>
                </div>
                 <button onClick={onClose} className="absolute top-2 right-2 bg-black/50 text-white rounded-full p-1 hover:bg-black/80 transition">
                    <Icon name="x-mark" className="w-5 h-5"/>
                </button>
            </div>
        </div>
    );
};

interface ImageEditorProps {
    state: ImageEditorState;
    setState: React.Dispatch<React.SetStateAction<ImageEditorState>>;
    onEditComplete: (details: {
        sourceImage: SourceImage;
        maskImage: SourceImage;
        prompt: string;
        resultImage: string;
    }) => void;
    onCreateVideoRequest: (imageUrl: string) => void;
    modelConfig?: ModelConfig;
    onAdjustRequest: (imageUrl: string) => void;
}

export const ImageEditor: React.FC<ImageEditorProps> = ({ 
    state,
    setState,
    onEditComplete,
    onCreateVideoRequest,
    modelConfig,
    onAdjustRequest
}) => {
  const { sourceImage, prompt, brushSize, resultImage, isLoading, drawingHistory } = state;
  const [isDrawing, setIsDrawing] = useState(false);
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [isZoomed, setIsZoomed] = useState(false);
  const [isResultFullscreen, setIsResultFullscreen] = useState(false);

  const sourceImageCanvasRef = useRef<HTMLCanvasElement>(null);
  const sourceDrawingCanvasRef = useRef<HTMLCanvasElement>(null);
  const sourceContainerRef = useRef<HTMLDivElement>(null);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const sourceImageUrlForSlider = sourceImage ? `data:${sourceImage.mimeType};base64,${sourceImage.base64}` : null;

  const clearMask = useCallback(() => {
    const canvas = sourceDrawingCanvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (canvas && ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    setState(prev => ({ ...prev, drawingHistory: [] }));
  }, [setState]);

  const handleRemoveImage = () => {
      setState(prev => ({...prev, sourceImage: null, resultImage: null, drawingHistory: []}));
      if (fileInputRef.current) {
          fileInputRef.current.value = '';
      }
  };

  const processFile = (file: File) => {
    if (file && file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = (e) => {
        const base64 = (e.target?.result as string).split(',')[1];
        if (base64) {
          setState(prev => ({
              ...prev,
              sourceImage: { base64, mimeType: file.type },
              resultImage: null,
              drawingHistory: []
          }));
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

  const drawImageOnCanvas = useCallback(() => {
    if (!sourceImage || !sourceImageCanvasRef.current || !sourceDrawingCanvasRef.current || !sourceContainerRef.current) return;
    
    const imageEl = new Image();
    imageEl.src = `data:${sourceImage.mimeType};base64,${sourceImage.base64}`;
    imageEl.onload = () => {
        [sourceImageCanvasRef, sourceDrawingCanvasRef].forEach(ref => {
          if(ref.current) {
            ref.current.width = imageEl.width;
            ref.current.height = imageEl.height;
          }
      });
      
      const ctx = sourceImageCanvasRef.current?.getContext('2d');
      ctx?.drawImage(imageEl, 0, 0, imageEl.width, imageEl.height);
      
      // Restore the last drawing state if it exists
      if (drawingHistory.length > 0) {
          const drawingCtx = sourceDrawingCanvasRef.current?.getContext('2d');
          const lastDrawingImg = new Image();
          lastDrawingImg.src = drawingHistory[drawingHistory.length - 1];
          lastDrawingImg.onload = () => {
              drawingCtx?.drawImage(lastDrawingImg, 0, 0);
          }
      } else {
           const drawingCtx = sourceDrawingCanvasRef.current?.getContext('2d');
           drawingCtx?.clearRect(0,0,imageEl.width, imageEl.height);
      }
    };
  }, [sourceImage, drawingHistory]);

  useEffect(() => {
    drawImageOnCanvas();
  }, [drawImageOnCanvas]);

  const getMousePos = (canvas: HTMLCanvasElement, evt: MouseEvent | React.MouseEvent) => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (evt.clientX - rect.left) * scaleX,
      y: (evt.clientY - rect.top) * scaleY
    };
  };

  const startDrawing = useCallback((e: React.MouseEvent) => {
    setIsDrawing(true);
    const pos = getMousePos(sourceDrawingCanvasRef.current!, e);
    const ctx = sourceDrawingCanvasRef.current?.getContext('2d');
    if (!ctx) return;
    ctx.beginPath();
    ctx.moveTo(pos.x, pos.y);
  }, []);

  const draw = useCallback((e: React.MouseEvent) => {
    if (!isDrawing) return;
    const pos = getMousePos(sourceDrawingCanvasRef.current!, e);
    const ctx = sourceDrawingCanvasRef.current?.getContext('2d');
    if (!ctx) return;
    ctx.lineTo(pos.x, pos.y);
    ctx.strokeStyle = `rgba(236, 72, 153, 0.7)`;
    ctx.lineWidth = brushSize;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
  }, [isDrawing, brushSize]);

  const stopDrawing = useCallback(() => {
    const canvas = sourceDrawingCanvasRef.current;
    if (canvas) {
        setState(prev => ({...prev, drawingHistory: [...prev.drawingHistory, canvas.toDataURL()]}));
    }
    setIsDrawing(false);
  }, [setState]);

  const handleUndo = useCallback(() => {
      if(drawingHistory.length === 0) return;
      const newHistory = drawingHistory.slice(0, -1);
      setState(prev => ({ ...prev, drawingHistory: newHistory }));
  }, [drawingHistory, setState]);
  
  const handleZoomSave = useCallback((finalDrawingDataUrl: string) => {
      setState(prev => ({ ...prev, drawingHistory: [...prev.drawingHistory, finalDrawingDataUrl] }));
      setIsZoomed(false);
  }, [setState]);
  
  const generateMaskImage = (): SourceImage | null => {
    const drawingCanvas = sourceDrawingCanvasRef.current;
    if (!drawingCanvas) return null;

    const maskCanvas = document.createElement('canvas');
    maskCanvas.width = drawingCanvas.width;
    maskCanvas.height = drawingCanvas.height;
    const maskCtx = maskCanvas.getContext('2d');
    if(!maskCtx) return null;

    maskCtx.fillStyle = 'black';
    maskCtx.fillRect(0, 0, maskCanvas.width, maskCanvas.height);
    
    maskCtx.globalCompositeOperation = 'source-over';
    maskCtx.drawImage(drawingCanvas, 0, 0);
    maskCtx.globalCompositeOperation = 'source-in';
    maskCtx.fillStyle = 'white';
    maskCtx.fillRect(0, 0, maskCanvas.width, maskCanvas.height);

    const dataUrl = maskCanvas.toDataURL('image/png');
    const base64 = dataUrl.split(',')[1];
    return { base64, mimeType: 'image/png' };
  };

  const handleGenerate = async () => {
    if (!sourceImage || !prompt) {
      alert("Vui lòng tải ảnh và nhập mô tả để chỉnh sửa.");
      return;
    }
    
    const maskImage = generateMaskImage();
    if (!maskImage) {
        alert("Không thể tạo vùng chọn (mask).");
        return;
    }
    setState(prev => ({ ...prev, isLoading: true, resultImage: null, maskImageForHistory: maskImage }));

    try {
      const result = await editImage(sourceImage, maskImage, prompt, modelConfig);
      if(result) {
        setState(prev => ({...prev, resultImage: result }));
        onEditComplete({ sourceImage, maskImage, prompt, resultImage: result });
      } else {
        throw new Error("API did not return an image.");
      }
    } catch (error) {
      console.error("Image editing failed:", error);
      alert(`Đã xảy ra lỗi khi chỉnh sửa ảnh: ${error instanceof Error ? error.message : "Unknown error"}`);
    } finally {
      setState(prev => ({ ...prev, isLoading: false }));
    }
  };
  
  const handleContinueEditing = () => {
    if (!resultImage) return;
    const newSource = dataUrlToSourceImage(resultImage);
    if (newSource) {
        setState(prev => ({...prev, sourceImage: newSource, resultImage: null, drawingHistory: []}));
    }
  };

  return (
    <>
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
      {/* Left Column - Controls & Editor */}
      <div className="lg:col-span-1 flex flex-col gap-6">
        <div className="bg-[var(--bg-surface-1)] backdrop-blur-lg p-6 rounded-xl border border-[var(--border-1)]">
          <h2 className="text-lg font-semibold text-[var(--text-primary)] mb-4">1. Ảnh Gốc & Vùng Sửa</h2>
          {sourceImage ? (
             <div ref={sourceContainerRef} className="relative group w-full aspect-square">
                <canvas ref={sourceImageCanvasRef} className="absolute inset-0 w-full h-full object-contain rounded-md bg-black/20" />
                <canvas
                    ref={sourceDrawingCanvasRef}
                    className="absolute inset-0 w-full h-full object-contain cursor-crosshair rounded-md"
                    onMouseDown={startDrawing}
                    onMouseMove={draw}
                    onMouseUp={stopDrawing}
                    onMouseLeave={stopDrawing}
                />
                <button
                onClick={handleRemoveImage}
                className="absolute top-1 right-1 bg-black/50 rounded-full text-white hover:bg-black/80 p-0.5 transition-colors opacity-0 group-hover:opacity-100 z-10"
                aria-label="Xóa ảnh gốc"
                title="Xóa ảnh gốc"
                >
                    <Icon name="x-circle" className="w-5 h-5" />
                </button>
                <button
                onClick={() => setState(prev => ({ ...prev, drawingHistory: [] }))}
                className="absolute top-2 right-8 bg-black/50 rounded-full text-white hover:bg-black/80 p-1.5 transition-colors opacity-0 group-hover:opacity-100"
                aria-label="Xóa vùng chọn (Mask)"
                title="Xóa vùng chọn (Mask)"
                >
                    <Icon name="trash" className="w-4 h-4" />
                </button>
                <button
                onClick={handleUndo}
                className="absolute top-2 right-16 bg-black/50 rounded-full text-white hover:bg-black/80 p-1.5 transition-colors opacity-0 group-hover:opacity-100"
                aria-label="Hoàn tác"
                title="Hoàn tác"
                disabled={drawingHistory.length === 0}
                >
                    <Icon name="arrow-uturn-left" className="w-4 h-4" />
                </button>
                 <button
                onClick={() => setIsZoomed(true)}
                className="absolute bottom-2 right-2 bg-black/50 rounded-full text-white hover:bg-black/80 p-1.5 transition-colors opacity-0 group-hover:opacity-100"
                aria-label="Phóng to để vẽ"
                title="Phóng to để vẽ"
                >
                    <Icon name="arrows-expand" className="w-4 h-4" />
                </button>
             </div>
          ) : (
            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              className={`relative group border-2 border-dashed rounded-lg p-4 flex items-center justify-center h-64 transition-colors cursor-pointer ${isDraggingOver ? 'border-[var(--border-interactive)] bg-[var(--bg-surface-2)]' : 'border-[var(--border-2)]'}`}
              onClick={() => fileInputRef.current?.click()}
            >
                <div className="text-center text-[var(--text-secondary)] pointer-events-none">
                    <p>Nhấp hoặc kéo ảnh vào đây</p>
                    <p className="text-xs">PNG, JPG, WEBP</p>
                </div>
            </div>
          )}
          <input type="file" ref={fileInputRef} onChange={handleFileChange} className="hidden" accept="image/png, image/jpeg, image/webp" />
          {sourceImage && (
              <button onClick={handleRemoveImage} className="mt-2 text-xs text-[var(--text-danger)] hover:underline w-full text-center">Chọn ảnh khác</button>
          )}
        </div>

        <div className="bg-[var(--bg-surface-1)] backdrop-blur-lg p-6 rounded-xl border border-[var(--border-1)] flex flex-col gap-4">
             <h2 className="text-lg font-semibold text-[var(--text-primary)]">2. Công Cụ</h2>
             <div>
                <label className="block text-sm font-medium text-[var(--text-secondary)] mb-2">Mô tả thay đổi</label>
                <textarea
                    value={prompt}
                    onChange={(e) => setState(prev => ({...prev, prompt: e.target.value}))}
                    placeholder="Ví dụ: Xóa người đang đi bộ, thêm một cái cây vào chỗ trống..."
                    className="w-full bg-[var(--bg-surface-3)] p-2 rounded-md h-24 resize-none text-sm focus:ring-2 focus:ring-[var(--ring-focus)] focus:outline-none"
                />
             </div>
             <button
                onClick={handleGenerate}
                disabled={isLoading || !sourceImage || !prompt}
                className="w-full bg-[var(--bg-interactive)] hover:bg-[var(--bg-interactive-hover)] text-[var(--text-interactive)] font-bold py-3 px-4 rounded transition-colors flex items-center justify-center gap-2 disabled:bg-[var(--bg-disabled)] disabled:cursor-not-allowed"
            >
                <Icon name="sparkles" className="w-5 h-5" />
                {isLoading ? 'Đang Xử Lý...' : 'Thực Hiện Thay Đổi'}
            </button>
        </div>
      </div>

      {/* Right Column - Result */}
      <div className="lg:col-span-2">
        <div className="bg-[var(--bg-surface-1)] backdrop-blur-lg p-6 rounded-xl border border-[var(--border-1)] h-full flex flex-col">
            <div className="flex justify-between items-center mb-4">
                <h2 className="text-lg font-semibold text-[var(--text-primary)]">Kết Quả</h2>
            </div>
            <div className="flex-grow bg-black/20 rounded-lg flex items-center justify-center min-h-[400px] relative">
                {isLoading ? (
                    <div className="flex flex-col items-center justify-center text-center p-4">
                        <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-slate-100"></div>
                        <p className="mt-4 font-semibold text-sm text-slate-200">AI đang chỉnh sửa ảnh của bạn...</p>
                    </div>
                ) : resultImage ? (
                    <div className="relative group w-full h-full flex items-center justify-center">
                        <ImageCompareSlider beforeImage={sourceImageUrlForSlider} afterImage={resultImage} />
                        <div className="absolute top-2 right-2 flex flex-col gap-2 opacity-0 group-hover:opacity-100 transition-opacity duration-300 z-20">
                            <button onClick={() => setIsResultFullscreen(true)} className="bg-[var(--bg-surface-3)]/80 backdrop-blur-sm border border-[var(--border-2)] hover:bg-[var(--bg-interactive)] text-[var(--text-primary)] hover:text-[var(--text-interactive)] font-bold text-xs px-3 py-2 rounded-md transition-colors flex items-center gap-1.5" title="Phóng To">
                                <Icon name="arrows-expand" className="w-4 h-4" />
                                <span>Phóng To</span>
                            </button>
                             <button onClick={() => onAdjustRequest(resultImage)} className="bg-[var(--bg-surface-3)]/80 backdrop-blur-sm border border-[var(--border-2)] hover:bg-[var(--bg-interactive)] text-[var(--text-primary)] hover:text-[var(--text-interactive)] font-bold text-xs px-3 py-2 rounded-md transition-colors flex items-center gap-1.5" title="Chỉnh màu">
                                <Icon name="adjustments" className="w-4 h-4" />
                                <span>Chỉnh màu</span>
                            </button>
                             <button onClick={() => onCreateVideoRequest(resultImage)} className="bg-[var(--bg-surface-3)]/80 backdrop-blur-sm border border-[var(--border-2)] hover:bg-[var(--bg-interactive)] text-[var(--text-primary)] hover:text-[var(--text-interactive)] font-bold text-xs px-3 py-2 rounded-md transition-colors flex items-center gap-1.5" title="Tạo Video Từ Ảnh Này">
                                <Icon name="film" className="w-4 h-4" />
                                <span>Tạo Video</span>
                            </button>
                            <a href={resultImage} download={`nbox-ai-edit-${Date.now()}.png`} className="bg-[var(--bg-surface-3)]/80 backdrop-blur-sm border border-[var(--border-2)] hover:bg-[var(--bg-interactive)] text-[var(--text-primary)] hover:text-[var(--text-interactive)] font-bold text-xs px-3 py-2 rounded-md transition-colors flex items-center gap-1.5" title="Tải">
                                <Icon name="download" className="w-4 h-4" />
                                <span>Tải</span>
                            </a>
                        </div>
                        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 opacity-0 group-hover:opacity-100 transition-opacity duration-300 z-20">
                             <button onClick={handleContinueEditing} className="bg-[var(--bg-interactive)] hover:bg-[var(--bg-interactive-hover)] text-[var(--text-interactive)] font-bold py-2 px-4 rounded-full shadow-lg transition-colors text-sm">
                                Tiếp Tục Sửa Ảnh Này
                            </button>
                        </div>
                    </div>
                ) : (
                    <div className="text-center text-[var(--text-tertiary)]">
                        <Icon name="photo" className="w-16 h-16 mx-auto mb-4" />
                        <p>Kết quả chỉnh sửa sẽ xuất hiện ở đây.</p>
                    </div>
                )}
            </div>
        </div>
      </div>
    </div>
    {isZoomed && sourceImage && (
        <ZoomEditorModal 
            image={sourceImage} 
            initialDrawingDataUrl={drawingHistory.length > 0 ? drawingHistory[drawingHistory.length - 1] : null}
            onClose={() => setIsZoomed(false)}
            onSave={handleZoomSave}
        />
    )}
    {isResultFullscreen && resultImage && (
        <ImageViewerModal imageUrl={resultImage} onClose={() => setIsResultFullscreen(false)} />
    )}
    </>
  );
};
