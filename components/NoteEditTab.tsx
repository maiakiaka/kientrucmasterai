
import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Icon } from './icons';
import { generateImages } from '../services/geminiService';
import type { SourceImage, NoteEditState, ModelConfig } from '../types';

// --- Reusable Components ---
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
                className={`relative group border-2 border-dashed rounded-lg p-4 flex items-center justify-center h-full transition-colors cursor-pointer ${isDraggingOver ? 'border-[var(--border-interactive)] bg-[var(--bg-surface-2)]' : 'border-[var(--border-2)] hover:border-[var(--border-interactive)]'}`}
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
                        <Icon name="pencil" className="w-12 h-12 mx-auto mb-2 opacity-50" />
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

// --- Object-Based Annotation System ---

type Point = { x: number; y: number };

interface AnnotationBase {
    id: string;
    type: 'arrow' | 'text';
    color: string;
}

interface ArrowAnnotation extends AnnotationBase {
    type: 'arrow';
    start: Point;
    end: Point;
    width: number;
}

interface TextAnnotation extends AnnotationBase {
    type: 'text';
    position: Point;
    text: string;
    fontSize: number;
}

type Annotation = ArrowAnnotation | TextAnnotation;

// Available Colors
const COLORS = [
    '#ef4444', // Red
    '#ffffff', // White
    '#000000', // Black
    '#facc15', // Yellow
    '#3b82f6', // Blue
    '#22c55e', // Green
];

const AnnotatorCanvas: React.FC<{
    sourceImage: SourceImage;
    onSave: (annotatedDataUrl: string) => void;
    onCancel: () => void;
}> = ({ sourceImage, onSave, onCancel }) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const imageRef = useRef<HTMLImageElement>(null);
    
    // State
    const [annotations, setAnnotations] = useState<Annotation[]>([]);
    const [selectedId, setSelectedId] = useState<string | null>(null);
    const [tool, setTool] = useState<'arrow' | 'text' | 'select'>('select');
    
    // Style Config
    const [strokeWidth, setStrokeWidth] = useState(5);
    const [fontSize, setFontSize] = useState(24);
    const [currentColor, setCurrentColor] = useState('#ef4444');
    
    // Interaction State
    const [isDragging, setIsDragging] = useState(false);
    const [dragStart, setDragStart] = useState<Point | null>(null); // Last mouse position for calculating delta
    const [creatingAnnotation, setCreatingAnnotation] = useState<ArrowAnnotation | null>(null);

    // History for Undo/Redo
    const [history, setHistory] = useState<Annotation[][]>([]);
    const [historyStep, setHistoryStep] = useState(-1);

    const pushHistory = (newState: Annotation[]) => {
        const newHistory = history.slice(0, historyStep + 1);
        newHistory.push(newState);
        setHistory(newHistory);
        setHistoryStep(newHistory.length - 1);
    };

    // Helper: Coordinate conversion
    const getRelativeCoords = (e: React.MouseEvent | MouseEvent): Point => {
        if (!containerRef.current) return { x: 0, y: 0 };
        const rect = containerRef.current.getBoundingClientRect();
        return {
            x: e.clientX - rect.left,
            y: e.clientY - rect.top
        };
    };

    // --- Actions ---

    const handleDelete = () => {
        if (selectedId) {
            const newAnnotations = annotations.filter(a => a.id !== selectedId);
            setAnnotations(newAnnotations);
            pushHistory(newAnnotations);
            setSelectedId(null);
        }
    };

    const handleUndo = () => {
        if (historyStep > 0) {
            setHistoryStep(prev => prev - 1);
            setAnnotations(history[historyStep - 1]);
        } else if (historyStep === 0) {
            setHistoryStep(-1);
            setAnnotations([]);
        }
    };

    const handleRedo = () => {
        if (historyStep < history.length - 1) {
            setHistoryStep(prev => prev + 1);
            setAnnotations(history[historyStep + 1]);
        }
    };

    // --- Interaction Handlers ---

    const handleMouseDown = (e: React.MouseEvent) => {
        if(e.button !== 0) return; // Only left click
        const coords = getRelativeCoords(e);

        // CASE 1: Adding Text
        if (tool === 'text') {
            const newText: TextAnnotation = {
                id: Date.now().toString(),
                type: 'text',
                position: coords,
                text: '', // Start empty to allow typing immediately
                fontSize: fontSize,
                color: currentColor
            };
            const nextAnnotations = [...annotations, newText];
            setAnnotations(nextAnnotations);
            pushHistory(nextAnnotations);
            setSelectedId(newText.id);
            setTool('select'); // Auto-switch to select for text editing
            return;
        }

        // CASE 2: Drawing Arrow
        if (tool === 'arrow') {
            setIsDragging(true);
            setDragStart(coords);
            const newArrow: ArrowAnnotation = {
                id: 'temp',
                type: 'arrow',
                start: coords,
                end: coords,
                width: strokeWidth,
                color: currentColor
            };
            setCreatingAnnotation(newArrow);
            setSelectedId(null);
            return;
        }

        // CASE 3: Selecting Background (Deselect)
        if (tool === 'select') {
             setSelectedId(null);
        }
    };

    const handleMouseMove = (e: React.MouseEvent) => {
        const coords = getRelativeCoords(e);

        // Drawing Arrow Preview
        if (tool === 'arrow' && isDragging && creatingAnnotation) {
            setCreatingAnnotation({
                ...creatingAnnotation,
                end: coords
            });
            return;
        }

        // Moving Selected Object
        if (isDragging && selectedId && dragStart) {
            const dx = coords.x - dragStart.x;
            const dy = coords.y - dragStart.y;

            setAnnotations(prev => prev.map(ann => {
                if (ann.id !== selectedId) return ann;
                
                if (ann.type === 'text') {
                    return {
                        ...ann,
                        position: { x: ann.position.x + dx, y: ann.position.y + dy }
                    };
                } else {
                    return {
                        ...ann,
                        start: { x: ann.start.x + dx, y: ann.start.y + dy },
                        end: { x: ann.end.x + dx, y: ann.end.y + dy }
                    };
                }
            }));
            
            // Critical: Update dragStart to current position to prevent exponential movement
            setDragStart(coords); 
        }
    };

    const handleMouseUp = () => {
        // Finish Arrow
        if (tool === 'arrow' && isDragging && creatingAnnotation) {
            const finalArrow = { ...creatingAnnotation, id: Date.now().toString() };
            // Check minimum length to avoid accidental clicks
            const dx = finalArrow.end.x - finalArrow.start.x;
            const dy = finalArrow.end.y - finalArrow.start.y;
            if (Math.sqrt(dx*dx + dy*dy) > 10) {
                const nextAnnotations = [...annotations, finalArrow];
                setAnnotations(nextAnnotations);
                pushHistory(nextAnnotations);
                // Keep tool as 'arrow' to allow drawing multiple arrows
            }
            setCreatingAnnotation(null);
        } 
        // Finish Move
        else if (isDragging && selectedId) {
            // Push history only after drag ends
            pushHistory(annotations);
        }

        setIsDragging(false);
        setDragStart(null);
    };

    // Handler for starting a drag on an existing element
    const onElementMouseDown = (e: React.MouseEvent, id: string) => {
        // Allow selection/moving if in Select mode, or even in Arrow mode if clicking an existing object
        if (tool === 'select' || tool === 'arrow') { 
            e.stopPropagation(); // Prevent background click (deselect)
            setSelectedId(id);
            setIsDragging(true);
            setDragStart(getRelativeCoords(e));
        }
    };

    // --- Property Updates ---

    const updateSelectedProperty = (key: 'fontSize' | 'width' | 'text' | 'color', value: any) => {
        if (!selectedId) return;
        setAnnotations(prev => prev.map(ann => {
            if (ann.id !== selectedId) return ann;
            // @ts-ignore
            return { ...ann, [key]: value };
        }));
    };

    const handleColorChange = (color: string) => {
        setCurrentColor(color);
        if (selectedId) {
            updateSelectedProperty('color', color);
        }
    };

    // --- Canvas Burning (Save) ---

    const handleSave = () => {
        if (!imageRef.current) return;
        
        const canvas = document.createElement('canvas');
        canvas.width = imageRef.current.naturalWidth;
        canvas.height = imageRef.current.naturalHeight;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        // 1. Draw Base Image
        ctx.drawImage(imageRef.current, 0, 0);

        // Calculate scale factor (Natural vs Display)
        const displayWidth = imageRef.current.width;
        const displayHeight = imageRef.current.height;
        const scaleX = canvas.width / displayWidth;
        const scaleY = canvas.height / displayHeight;

        // 2. Draw Annotations
        annotations.forEach(ann => {
            ctx.fillStyle = ann.color;
            ctx.strokeStyle = ann.color;

            if (ann.type === 'arrow') {
                const sx = ann.start.x * scaleX;
                const sy = ann.start.y * scaleY;
                const ex = ann.end.x * scaleX;
                const ey = ann.end.y * scaleY;
                const lw = ann.width * scaleX;

                const headlen = lw * 3; 
                const dx = ex - sx;
                const dy = ey - sy;
                const angle = Math.atan2(dy, dx);

                ctx.lineWidth = lw;
                ctx.lineCap = 'round';
                
                ctx.beginPath();
                ctx.moveTo(sx, sy);
                ctx.lineTo(ex, ey);
                ctx.stroke();

                // Arrowhead
                ctx.beginPath();
                ctx.moveTo(ex, ey);
                ctx.lineTo(ex - headlen * Math.cos(angle - Math.PI / 6), ey - headlen * Math.sin(angle - Math.PI / 6));
                ctx.lineTo(ex - headlen * Math.cos(angle + Math.PI / 6), ey - headlen * Math.sin(angle + Math.PI / 6));
                ctx.fill();
            } else if (ann.type === 'text') {
                const fs = ann.fontSize * scaleX;
                ctx.font = `bold ${fs}px Inter, sans-serif`;
                ctx.textBaseline = 'top';
                
                // Add rudimentary shadow for canvas text for better readability
                ctx.shadowColor = "rgba(0,0,0,0.8)";
                ctx.shadowBlur = 4;
                ctx.shadowOffsetX = 0;
                ctx.shadowOffsetY = 1;
                
                // Handle multi-line text for canvas
                const lines = ann.text.split('\n');
                const lineHeight = fs * 1.2;
                lines.forEach((line, i) => {
                    ctx.fillText(line, ann.position.x * scaleX, (ann.position.y * scaleY) + (i * lineHeight));
                });
                
                // Reset shadow
                ctx.shadowColor = "transparent";
                ctx.shadowBlur = 0;
            }
        });

        onSave(canvas.toDataURL('image/png'));
    };

    // --- Render Helpers ---

    const renderArrow = (ann: ArrowAnnotation) => {
        const isSelected = ann.id === selectedId;
        const headlen = ann.width * 3;
        const dx = ann.end.x - ann.start.x;
        const dy = ann.end.y - ann.start.y;
        const angle = Math.atan2(dy, dx);

        const p1 = {
            x: ann.end.x - headlen * Math.cos(angle - Math.PI / 6),
            y: ann.end.y - headlen * Math.sin(angle - Math.PI / 6)
        };
        const p2 = {
            x: ann.end.x - headlen * Math.cos(angle + Math.PI / 6),
            y: ann.end.y - headlen * Math.sin(angle + Math.PI / 6)
        };

        return (
            <g 
                key={ann.id} 
                onMouseDown={(e) => onElementMouseDown(e, ann.id)}
                className={`cursor-move ${isSelected ? 'opacity-90' : ''}`}
            >
                {/* Transparent thick line for easier hit detection/moving */}
                <line x1={ann.start.x} y1={ann.start.y} x2={ann.end.x} y2={ann.end.y} stroke="transparent" strokeWidth={ann.width + 30} />
                <path d={`M${ann.end.x},${ann.end.y} L${p1.x},${p1.y} L${p2.x},${p2.y} Z`} fill="transparent" stroke="transparent" strokeWidth={30} />

                {/* Visible Arrow */}
                <line x1={ann.start.x} y1={ann.start.y} x2={ann.end.x} y2={ann.end.y} stroke={ann.color} strokeWidth={ann.width} strokeLinecap="round" />
                <path d={`M${ann.end.x},${ann.end.y} L${p1.x},${p1.y} L${p2.x},${p2.y} Z`} fill={ann.color} />
                
                {isSelected && (
                    <>
                        <circle cx={ann.start.x} cy={ann.start.y} r={6} fill="white" stroke="#2563eb" strokeWidth={2} />
                        <circle cx={ann.end.x} cy={ann.end.y} r={6} fill="white" stroke="#2563eb" strokeWidth={2} />
                    </>
                )}
            </g>
        );
    };

    return (
        <div className="fixed inset-0 bg-black/90 backdrop-blur-sm z-50 flex flex-col font-sans">
            {/* Toolbar */}
            <div className="flex items-center justify-between p-4 bg-[var(--bg-surface-4)] border-b border-[var(--border-1)] flex-wrap gap-2 flex-shrink-0">
                <div className="flex items-center gap-4 flex-wrap">
                    <h3 className="text-lg font-bold text-white hidden md:block">Ghi chú</h3>
                    
                    <div className="flex bg-[var(--bg-surface-3)] rounded-lg p-1 gap-1">
                        <button 
                            onClick={() => setTool('select')} 
                            className={`px-3 py-2 rounded-md transition-colors ${tool === 'select' ? 'bg-[var(--bg-interactive)] text-white' : 'text-[var(--text-secondary)] hover:text-white'}`}
                            title="Chọn & Di chuyển"
                        >
                            <Icon name="cursor-arrow-rays" className="w-5 h-5"/>
                        </button>
                        <button 
                            onClick={() => setTool('arrow')} 
                            className={`px-3 py-2 rounded-md transition-colors ${tool === 'arrow' ? 'bg-[var(--bg-interactive)] text-white' : 'text-[var(--text-secondary)] hover:text-white'}`}
                            title="Vẽ Mũi Tên"
                        >
                            <Icon name="arrow-right-circle" className="w-5 h-5"/>
                        </button>
                        <button 
                            onClick={() => setTool('text')} 
                            className={`px-3 py-2 rounded-md transition-colors ${tool === 'text' ? 'bg-[var(--bg-interactive)] text-white' : 'text-[var(--text-secondary)] hover:text-white'}`}
                            title="Thêm Chữ"
                        >
                            <Icon name="pencil" className="w-5 h-5"/>
                        </button>
                    </div>

                    <div className="h-8 w-px bg-gray-600 mx-2 hidden sm:block"></div>
                    
                    {/* Size Controls */}
                    <div className="flex items-center gap-4">
                        {(!selectedId || annotations.find(a => a.id === selectedId)?.type === 'text') && (
                            <div className="flex items-center gap-2">
                                <span className="text-xs text-[var(--text-secondary)] hidden sm:inline">Cỡ chữ</span>
                                <input 
                                    type="range" min="12" max="72" 
                                    value={selectedId ? (annotations.find(a => a.id === selectedId) as TextAnnotation)?.fontSize || fontSize : fontSize}
                                    onChange={(e) => {
                                        const val = Number(e.target.value);
                                        setFontSize(val);
                                        updateSelectedProperty('fontSize', val);
                                    }}
                                    className="w-20 sm:w-24 accent-[var(--bg-interactive)]"
                                    title="Cỡ chữ"
                                />
                            </div>
                        )}
                        
                        {(!selectedId || annotations.find(a => a.id === selectedId)?.type === 'arrow') && (
                            <div className="flex items-center gap-2">
                                <span className="text-xs text-[var(--text-secondary)] hidden sm:inline">Độ dày</span>
                                <input 
                                    type="range" min="2" max="20" 
                                    value={selectedId ? (annotations.find(a => a.id === selectedId) as ArrowAnnotation)?.width || strokeWidth : strokeWidth}
                                    onChange={(e) => {
                                        const val = Number(e.target.value);
                                        setStrokeWidth(val);
                                        updateSelectedProperty('width', val);
                                    }}
                                    className="w-20 sm:w-24 accent-[var(--bg-interactive)]"
                                    title="Độ dày mũi tên"
                                />
                            </div>
                        )}
                    </div>

                    <div className="h-8 w-px bg-gray-600 mx-2 hidden sm:block"></div>

                    {/* Color Palette */}
                    <div className="flex items-center gap-2">
                        {COLORS.map(color => {
                            const active = selectedId 
                                ? (annotations.find(a => a.id === selectedId)?.color === color)
                                : (currentColor === color);
                            return (
                                <button
                                    key={color}
                                    onClick={() => handleColorChange(color)}
                                    className={`w-6 h-6 rounded-full border-2 transition-transform hover:scale-110 ${active ? 'border-white scale-110' : 'border-transparent'}`}
                                    style={{ backgroundColor: color }}
                                    title={color}
                                />
                            );
                        })}
                    </div>

                    <div className="flex items-center gap-1 ml-2">
                        <button onClick={handleUndo} disabled={historyStep <= -1} className="p-2 text-[var(--text-secondary)] hover:text-white disabled:opacity-30"><Icon name="arrow-uturn-left" className="w-5 h-5"/></button>
                        <button onClick={handleRedo} disabled={historyStep >= history.length - 1} className="p-2 text-[var(--text-secondary)] hover:text-white disabled:opacity-30"><Icon name="arrow-uturn-right" className="w-5 h-5"/></button>
                        {selectedId && (
                            <button onClick={handleDelete} className="p-2 text-red-500 hover:text-red-400 bg-red-500/10 rounded-full ml-2"><Icon name="trash" className="w-5 h-5"/></button>
                        )}
                    </div>
                </div>

                <div className="flex gap-3 mt-2 sm:mt-0">
                    <button onClick={onCancel} className="px-4 py-2 rounded-lg text-sm font-semibold text-[var(--text-secondary)] hover:bg-[var(--bg-surface-3)]">Hủy</button>
                    <button onClick={handleSave} className="px-4 py-2 rounded-lg text-sm font-bold bg-[var(--bg-interactive)] text-white hover:bg-[var(--bg-interactive-hover)] shadow-lg flex items-center gap-2">
                        <Icon name="check-circle" className="w-4 h-4"/> Hoàn Tất
                    </button>
                </div>
            </div>

            {/* Workspace */}
            <div 
                className="flex-grow flex items-start justify-center bg-black/50 overflow-auto select-none custom-scrollbar p-4"
                onMouseDown={() => setSelectedId(null)} // Click outside to deselect
            >
                <div 
                    ref={containerRef}
                    className="relative shadow-2xl mx-auto my-4"
                    style={{ cursor: tool === 'select' ? 'default' : 'crosshair' }}
                    onMouseDown={handleMouseDown}
                    onMouseMove={handleMouseMove}
                    onMouseUp={handleMouseUp}
                >
                    <img 
                        ref={imageRef}
                        src={`data:${sourceImage.mimeType};base64,${sourceImage.base64}`} 
                        className="block max-w-full h-auto pointer-events-none select-none"
                        draggable={false}
                        alt="Canvas Base"
                    />

                    <svg className="absolute inset-0 w-full h-full pointer-events-none">
                        {annotations.filter(a => a.type === 'arrow').map(ann => renderArrow(ann as ArrowAnnotation))}
                        {creatingAnnotation && (
                            <line 
                                x1={creatingAnnotation.start.x} y1={creatingAnnotation.start.y} 
                                x2={creatingAnnotation.end.x} y2={creatingAnnotation.end.y} 
                                stroke={creatingAnnotation.color} strokeWidth={creatingAnnotation.width} strokeLinecap="round" opacity={0.5} 
                            />
                        )}
                    </svg>

                    {annotations.filter(a => a.type === 'text').map((ann) => {
                        const tAnn = ann as TextAnnotation;
                        const isSelected = selectedId === tAnn.id;
                        return (
                            <div
                                key={tAnn.id}
                                style={{
                                    position: 'absolute',
                                    left: tAnn.position.x,
                                    top: tAnn.position.y,
                                    color: tAnn.color,
                                    cursor: 'move',
                                    minWidth: '50px'
                                }}
                                onMouseDown={(e) => onElementMouseDown(e, tAnn.id)}
                            >
                                {/* Drag Handle - Only visible when selected */}
                                {isSelected && (
                                    <>
                                        <div className="absolute -top-6 left-0 bg-[var(--bg-interactive)] text-white p-1 rounded-t cursor-grab active:cursor-grabbing z-50 flex items-center justify-center pointer-events-auto">
                                            <Icon name="cursor-arrow-rays" className="w-3 h-3" />
                                        </div>
                                        <div className="absolute inset-0 border border-dashed border-[var(--bg-interactive)] pointer-events-none"></div>
                                    </>
                                )}
                                
                                <textarea 
                                    value={tAnn.text}
                                    onChange={(e) => {
                                        updateSelectedProperty('text', e.target.value);
                                        // Auto-resize
                                        e.target.style.height = 'auto';
                                        e.target.style.height = e.target.scrollHeight + 'px';
                                    }}
                                    onMouseDown={(e) => e.stopPropagation()} // Stop propagation to allow text selection/typing
                                    onFocus={() => setSelectedId(tAnn.id)} // Ensures selection when clicking to type
                                    className="bg-transparent border-none outline-none overflow-hidden resize-none pointer-events-auto placeholder-white/50"
                                    style={{ 
                                        color: 'inherit', 
                                        fontSize: `${tAnn.fontSize}px`, 
                                        fontWeight: 'bold',
                                        fontFamily: 'Inter, sans-serif',
                                        width: `${Math.max(tAnn.text.length, 10) + 2}ch`,
                                        height: 'auto',
                                        minHeight: '1.2em',
                                        maxWidth: '80vw',
                                        lineHeight: '1.2',
                                        padding: '4px',
                                        textShadow: '0px 1px 4px rgba(0,0,0,0.8)' // Text shadow for better readability
                                    }}
                                    autoFocus={isSelected}
                                    placeholder="Nhập văn bản..."
                                />
                            </div>
                        );
                    })}
                </div>
            </div>
            <div className="bg-[var(--bg-surface-4)] p-2 text-center text-xs text-[var(--text-tertiary)] border-t border-[var(--border-1)] flex-shrink-0">
                {tool === 'arrow' && 'Kéo chuột để vẽ mũi tên.'}
                {tool === 'text' && 'Click vào ảnh để thêm chữ.'}
                {tool === 'select' && 'Chọn đối tượng để chỉnh sửa/di chuyển/đổi màu.'}
            </div>
        </div>
    );
};

interface NoteEditTabProps {
    state: NoteEditState;
    setState: React.Dispatch<React.SetStateAction<NoteEditState>>;
    onGenerationComplete: (prompt: string, resultImage: string) => void;
    modelConfig?: ModelConfig;
    onAdjustRequest: (imageUrl: string) => void;
}

export const NoteEditTab: React.FC<NoteEditTabProps> = ({ state, setState, onGenerationComplete, modelConfig, onAdjustRequest }) => {
    const { sourceImage, resultImage, isLoading } = state;
    const [annotatedImagePreview, setAnnotatedImagePreview] = useState<string | null>(null); // Base64 of image + notes
    const [isAnnotatorOpen, setIsAnnotatorOpen] = useState(false);
    const [fullscreenImage, setFullscreenImage] = useState<string | null>(null);

    const handleAnnotatorSave = (dataUrl: string) => {
        setAnnotatedImagePreview(dataUrl);
        setIsAnnotatorOpen(false);
    };

    const handleGenerate = async () => {
        if (!annotatedImagePreview || !sourceImage) {
            alert("Vui lòng ghi chú lên ảnh trước.");
            return;
        }

        setState(prev => ({ ...prev, isLoading: true, resultImage: null }));

        try {
            // Prepare source for Gemini
            const source: SourceImage = {
                base64: annotatedImagePreview.split(',')[1],
                mimeType: annotatedImagePreview.match(/data:(image\/[a-z]+);/)?.[1] || 'image/png'
            };

            const prompt = "Thực hiện chỉnh sửa theo những ghi chú trên ảnh";

            // Use exterior mode for generic editing
            const results = await generateImages(
                source,
                prompt,
                'exterior',
                1,
                'Auto', // Preserve aspect ratio
                null,
                false,
                true, // useRawPrompt
                false,
                modelConfig
            );

            if (results && results.length > 0) {
                setState(prev => ({ ...prev, resultImage: results[0] }));
                onGenerationComplete(prompt, results[0]);
            } else {
                throw new Error("AI did not return an image.");
            }

        } catch (error) {
            console.error("Note edit failed:", error);
            alert(`Lỗi: ${error instanceof Error ? error.message : String(error)}`);
        } finally {
            setState(prev => ({ ...prev, isLoading: false }));
        }
    };

    return (
        <>
           
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Left: Input & Preview */}
                <div className="lg:col-span-1 flex flex-col gap-6">
                    <Section title="1. Ảnh Gốc & Ghi Chú">
                        <div className="flex flex-col h-full gap-4">
                            {!sourceImage ? (
                                <ImageUpload 
                                    sourceImage={null} 
                                    onImageUpload={(img) => {
                                        setState(prev => ({ ...prev, sourceImage: img, resultImage: null }));
                                        setAnnotatedImagePreview(null);
                                    }} 
                                    onRemove={() => {}}
                                />
                            ) : (
                                <div className="flex-grow bg-black/10 rounded-lg border border-[var(--border-1)] p-4 flex flex-col items-center justify-center overflow-hidden relative group">
                                    <img 
                                        src={annotatedImagePreview || `data:${sourceImage.mimeType};base64,${sourceImage.base64}`} 
                                        alt="Preview" 
                                        className="max-w-full max-h-[400px] object-contain shadow-md rounded" 
                                    />
                                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-3 backdrop-blur-sm rounded-lg">
                                        <button 
                                            onClick={() => setIsAnnotatorOpen(true)}
                                            className="bg-[var(--bg-interactive)] text-white px-4 py-2 rounded-lg font-bold shadow-lg hover:scale-105 transition-transform flex items-center gap-2"
                                        >
                                            <Icon name="pencil" className="w-5 h-5"/>
                                            {annotatedImagePreview ? 'Sửa Ghi Chú' : 'Bắt Đầu Ghi Chú'}
                                        </button>
                                        <button 
                                            onClick={() => { setState(prev => ({ ...prev, sourceImage: null })); setAnnotatedImagePreview(null); }}
                                            className="bg-white text-red-600 px-4 py-2 rounded-lg font-bold shadow-lg hover:scale-105 transition-transform flex items-center gap-2"
                                        >
                                            <Icon name="trash" className="w-5 h-5"/> Ảnh Khác
                                        </button>
                                    </div>
                                    {annotatedImagePreview && (
                                        <div className="absolute top-2 left-2 bg-green-600 text-white text-xs font-bold px-2 py-1 rounded shadow">
                                            Đã có ghi chú
                                        </div>
                                    )}
                                </div>
                            )}
                            
                            <div className="mt-auto">
                                <p className="text-sm text-[var(--text-secondary)] mb-2 italic text-center">
                                    "Vẽ mũi tên và viết ghi chú để chỉ định cho AI biết cần sửa gì."
                                </p>
                                <button
                                    onClick={handleGenerate}
                                    disabled={isLoading || !annotatedImagePreview}
                                    className="w-full bg-[var(--bg-interactive)] hover:bg-[var(--bg-interactive-hover)] text-[var(--text-interactive)] font-bold py-4 px-4 rounded-xl transition-all shadow-lg hover:shadow-xl flex items-center justify-center gap-2 disabled:bg-[var(--bg-disabled)] disabled:cursor-not-allowed transform hover:scale-[1.02]"
                                >
                                    <Icon name="sparkles" className="w-5 h-5" />
                                    {isLoading ? 'Đang Thực Hiện...' : 'Thực Hiện Chỉnh Sửa'}
                                </button>
                            </div>
                        </div>
                    </Section>
                </div>

                {/* Right: Result */}
                <div className="lg:col-span-2">
                    <Section title="2. Kết Quả">
                        <div className="w-full h-full bg-black/20 rounded-lg flex items-center justify-center relative overflow-hidden min-h-[400px]">
                            {isLoading ? (
                                <div className="flex flex-col items-center justify-center text-center p-4">
                                    <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-[var(--text-accent)] shadow-[0_0_15px_rgba(255,255,255,0.3)]"></div>
                                    <p className="mt-6 font-bold text-lg text-[var(--text-primary)] tracking-wide animate-pulse">AI ĐANG ĐỌC GHI CHÚ...</p>
                                </div>
                            ) : resultImage ? (
                                <div className="relative group w-full h-full flex items-center justify-center bg-[var(--bg-surface-4)]">
                                    <ImageCompareSlider 
                                        beforeImage={sourceImage ? `data:${sourceImage.mimeType};base64,${sourceImage.base64}` : null} 
                                        afterImage={resultImage} 
                                    />
                                    <div className="absolute top-2 right-2 flex flex-col gap-2 opacity-0 group-hover:opacity-100 transition-opacity duration-300 z-10">
                                        <button onClick={() => setFullscreenImage(resultImage)} className="bg-[var(--bg-surface-3)]/80 backdrop-blur-sm border border-[var(--border-2)] hover:bg-[var(--bg-interactive)] text-[var(--text-primary)] hover:text-[var(--text-interactive)] font-bold text-xs px-3 py-2 rounded-md transition-colors flex items-center gap-1.5" title="Phóng To">
                                            <Icon name="arrows-expand" className="w-4 h-4" />
                                        </button>
                                        <button onClick={() => onAdjustRequest(resultImage)} className="bg-[var(--bg-surface-3)]/80 backdrop-blur-sm border border-[var(--border-2)] hover:bg-[var(--bg-interactive)] text-[var(--text-primary)] hover:text-[var(--text-interactive)] font-bold text-xs px-3 py-2 rounded-md transition-colors flex items-center gap-1.5" title="Chỉnh màu">
                                            <Icon name="adjustments" className="w-4 h-4" />
                                        </button>
                                        <a href={resultImage} download={`nbox-ai-note-edit-${Date.now()}.png`} className="bg-[var(--bg-surface-3)]/80 backdrop-blur-sm border border-[var(--border-2)] hover:bg-[var(--bg-interactive)] text-[var(--text-primary)] hover:text-[var(--text-interactive)] font-bold text-xs px-3 py-2 rounded-md transition-colors flex items-center gap-1.5" title="Tải">
                                            <Icon name="download" className="w-4 h-4" />
                                        </a>
                                    </div>
                                </div>
                            ) : (
                                <div className="text-center text-[var(--text-tertiary)]">
                                    <Icon name="photo" className="w-20 h-20 mx-auto mb-4 opacity-30" />
                                    <p className="text-lg font-medium">Kết quả sẽ hiện ở đây</p>
                                </div>
                            )}
                        </div>
                    </Section>
                </div>
            </div>
     

            {isAnnotatorOpen && sourceImage && (
                <AnnotatorCanvas 
                    sourceImage={sourceImage}
                    onSave={handleAnnotatorSave}
                    onCancel={() => setIsAnnotatorOpen(false)}
                />
            )}

            {fullscreenImage && <ImageViewerModal imageUrl={fullscreenImage} onClose={() => setFullscreenImage(null)} />}
        </>
    );
};
