
import React, { useEffect, useRef, useState, useCallback } from 'react';
import * as THREE from 'three';
import { Icon } from '../components/icons';

interface VR360SphereViewerProps {
    imageUrl: string;
}

export const VR360SphereViewer: React.FC<VR360SphereViewerProps> = ({ imageUrl }) => {
    const containerRef = useRef<HTMLDivElement>(null);
    const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
    const sceneRef = useRef<THREE.Scene | null>(null);
    const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
    const clockRef = useRef(new THREE.Clock());
    
    const [isDragging, setIsDragging] = useState(false);
    const [autoRotate, setAutoRotate] = useState(true);
    const [isFullscreen, setIsFullscreen] = useState(false);
    
    // Internal state for camera and physics
    const state = useRef({
        isUserInteracting: false,
        onMouseDownMouseX: 0,
        onMouseDownMouseY: 0,
        onMouseDownLon: 0,
        onMouseDownLat: 0,
        targetLon: 0,
        targetLat: 0,
        targetFov: 75,
        lon: 0,
        lat: 0,
        fov: 75,
        pinchDist: 0,
    });

    const autoRotateRef = useRef(autoRotate);
    useEffect(() => {
        autoRotateRef.current = autoRotate;
    }, [autoRotate]);

    const handleReset = () => {
        state.current.targetLon = 0;
        state.current.targetLat = 0;
        state.current.targetFov = 75;
    };

    const handleZoom = (delta: number) => {
        state.current.targetFov = Math.max(10, Math.min(95, state.current.targetFov + delta));
    };

    const toggleFullscreen = useCallback(() => {
        if (!containerRef.current) return;
        if (!document.fullscreenElement) {
            containerRef.current.requestFullscreen().catch(err => {
                console.error(`Error attempting to enable full-screen mode: ${err.message}`);
            });
        } else {
            document.exitFullscreen();
        }
    }, []);

    useEffect(() => {
        const handleFsChange = () => setIsFullscreen(!!document.fullscreenElement);
        document.addEventListener('fullscreenchange', handleFsChange);
        return () => document.removeEventListener('fullscreenchange', handleFsChange);
    }, []);

    useEffect(() => {
        if (!containerRef.current) return;

        const width = containerRef.current.clientWidth || 800;
        const height = containerRef.current.clientHeight || 550;

        const scene = new THREE.Scene();
        sceneRef.current = scene;

        const camera = new THREE.PerspectiveCamera(75, width / height, 1, 1100);
        cameraRef.current = camera;

        const geometry = new THREE.SphereGeometry(500, 128, 64);
        geometry.scale(-1, 1, 1);

        const textureLoader = new THREE.TextureLoader();
        const texture = textureLoader.load(imageUrl);
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.wrapS = THREE.RepeatWrapping;
        texture.wrapT = THREE.ClampToEdgeWrapping;
        texture.repeat.x = -1;

        const material = new THREE.MeshBasicMaterial({ map: texture });
        const mesh = new THREE.Mesh(geometry, material);
        scene.add(mesh);

        const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        renderer.setSize(width, height);
        
        // Ensure standard DOM styles for fullscreen stability
        renderer.domElement.style.display = 'block';
        renderer.domElement.style.position = 'absolute';
        renderer.domElement.style.top = '0';
        renderer.domElement.style.left = '0';
        renderer.domElement.style.width = '100%';
        renderer.domElement.style.height = '100%';
        
        containerRef.current.appendChild(renderer.domElement);
        rendererRef.current = renderer;

        const getTouchDist = (touches: TouchList) => {
            const dx = touches[0].clientX - touches[1].clientX;
            const dy = touches[0].clientY - touches[1].clientY;
            return Math.sqrt(dx * dx + dy * dy);
        };

        const onPointerDown = (event: MouseEvent | TouchEvent) => {
            // Prevent interaction if clicking HUD elements
            if ((event.target as HTMLElement).closest('.vr-hud')) return;
            
            state.current.isUserInteracting = true;
            setIsDragging(true);

            if ('touches' in event && event.touches.length === 2) {
                state.current.pinchDist = getTouchDist(event.touches);
            } else {
                const clientX = 'touches' in event ? event.touches[0].clientX : event.clientX;
                const clientY = 'touches' in event ? event.touches[0].clientY : event.clientY;
                state.current.onMouseDownMouseX = clientX;
                state.current.onMouseDownMouseY = clientY;
                state.current.onMouseDownLon = state.current.targetLon;
                state.current.onMouseDownLat = state.current.targetLat;
            }
        };

        const onPointerMove = (event: MouseEvent | TouchEvent) => {
            if (!state.current.isUserInteracting) return;

            if ('touches' in event && event.touches.length === 2) {
                const dist = getTouchDist(event.touches);
                const delta = (state.current.pinchDist - dist) * 0.2;
                handleZoom(delta);
                state.current.pinchDist = dist;
            } else {
                const clientX = 'touches' in event ? event.touches[0].clientX : event.clientX;
                const clientY = 'touches' in event ? event.touches[0].clientY : event.clientY;
                state.current.targetLon = (state.current.onMouseDownMouseX - clientX) * 0.15 + state.current.onMouseDownLon;
                state.current.targetLat = (clientY - state.current.onMouseDownMouseY) * 0.15 + state.current.onMouseDownLat;
            }
        };

        const onPointerUp = () => {
            setIsDragging(false);
            state.current.isUserInteracting = false;
        };

        const onWheel = (event: WheelEvent) => {
            event.preventDefault();
            const delta = event.deltaY * 0.05;
            handleZoom(delta);
        };

        const domEl = containerRef.current;
        domEl.addEventListener('mousedown', onPointerDown);
        domEl.addEventListener('touchstart', onPointerDown, { passive: true });
        window.addEventListener('mousemove', onPointerMove);
        window.addEventListener('touchmove', onPointerMove, { passive: true });
        window.addEventListener('mouseup', onPointerUp);
        window.addEventListener('touchend', onPointerUp);
        domEl.addEventListener('wheel', onWheel, { passive: false });

        const animate = () => {
            if (!rendererRef.current || !sceneRef.current || !cameraRef.current) return;
            const delta = clockRef.current.getDelta();
            
            if (autoRotateRef.current && !state.current.isUserInteracting) {
                state.current.targetLon += 8 * delta;
            }

            const damping = 1 - Math.exp(-8 * delta); // Smoother, faster response

            state.current.targetLat = Math.max(-85, Math.min(85, state.current.targetLat));
            state.current.lat += (state.current.targetLat - state.current.lat) * damping;
            state.current.lon += (state.current.targetLon - state.current.lon) * damping;
            state.current.fov += (state.current.targetFov - state.current.fov) * damping;

            cameraRef.current.fov = state.current.fov;
            cameraRef.current.updateProjectionMatrix();

            const phi = THREE.MathUtils.degToRad(90 - state.current.lat);
            const theta = THREE.MathUtils.degToRad(state.current.lon);

            const x = 500 * Math.sin(phi) * Math.cos(theta);
            const y = 500 * Math.cos(phi);
            const z = 500 * Math.sin(phi) * Math.sin(theta);

            cameraRef.current.lookAt(x, y, z);
            rendererRef.current.render(sceneRef.current, cameraRef.current);
            requestAnimationFrame(animate);
        };
        const animFrame = requestAnimationFrame(animate);

        const handleResize = () => {
            if (!containerRef.current || !cameraRef.current || !rendererRef.current) return;
            const w = containerRef.current.clientWidth;
            const h = containerRef.current.clientHeight;
            if (w === 0 || h === 0) return;
            cameraRef.current.aspect = w / h;
            cameraRef.current.updateProjectionMatrix();
            rendererRef.current.setSize(w, h);
        };
        const resizeObserver = new ResizeObserver(handleResize);
        resizeObserver.observe(domEl);

        return () => {
            resizeObserver.disconnect();
            domEl.removeEventListener('mousedown', onPointerDown);
            domEl.removeEventListener('touchstart', onPointerDown);
            window.removeEventListener('mousemove', onPointerMove);
            window.removeEventListener('touchmove', onPointerMove);
            window.removeEventListener('mouseup', onPointerUp);
            window.removeEventListener('touchend', onPointerUp);
            domEl.removeEventListener('wheel', onWheel);
            cancelAnimationFrame(animFrame);
            if (rendererRef.current) {
                rendererRef.current.dispose();
                // Check if element exists before removing to avoid errors
                if (rendererRef.current.domElement.parentNode) {
                    rendererRef.current.domElement.parentNode.removeChild(rendererRef.current.domElement);
                }
            }
            geometry.dispose();
            material.dispose();
            texture.dispose();
        };
    }, [imageUrl]);

    return (
        <div 
            ref={containerRef} 
            className={`relative w-full h-full bg-black rounded-xl overflow-hidden border border-white/5 group ${isDragging ? 'cursor-grabbing' : 'cursor-grab'} ${isFullscreen ? 'fixed inset-0 z-[60] rounded-none' : ''}`}
            style={{ minHeight: isFullscreen ? '100vh' : '550px' }}
        >
            {/* Cinematic Floating HUD */}
            <div className="vr-hud absolute top-6 left-6 flex flex-col gap-3 z-20">
                <div className="flex flex-col bg-black/40 backdrop-blur-xl border border-white/10 rounded-2xl overflow-hidden shadow-2xl">
                    <button
                        onClick={() => setAutoRotate(!autoRotate)}
                        className={`p-4 transition-all flex items-center justify-center ${autoRotate ? 'bg-indigo-600 text-white shadow-lg' : 'text-white/60 hover:text-white hover:bg-white/10'}`}
                        title={autoRotate ? "Dừng xoay" : "Tự động xoay"}
                    >
                        <Icon name={autoRotate ? "pause" : "play"} className="w-5 h-5" />
                    </button>
                    
                    <div className="h-px bg-white/5 mx-2"></div>
                    
                    <button 
                        onClick={() => handleZoom(-8)} 
                        className="p-4 text-white/60 hover:text-white hover:bg-white/10 transition-colors"
                        title="Phóng to"
                    >
                        <Icon name="magnifying-glass-plus" className="w-5 h-5" />
                    </button>
                    <button 
                        onClick={() => handleZoom(8)} 
                        className="p-4 text-white/60 hover:text-white hover:bg-white/10 transition-colors"
                        title="Thu nhỏ"
                    >
                        <Icon name="magnifying-glass-minus" className="w-5 h-5" />
                    </button>
                    
                    <div className="h-px bg-white/5 mx-2"></div>

                    <button
                        onClick={handleReset}
                        className="p-4 text-white/60 hover:text-white hover:bg-white/10 transition-colors"
                        title="Góc nhìn mặc định"
                    >
                        <Icon name="arrow-path" className="w-5 h-5" />
                    </button>
                </div>
            </div>

            <div className="vr-hud absolute top-6 right-6 z-20">
                <button
                    onClick={toggleFullscreen}
                    className="p-4 bg-black/40 backdrop-blur-xl border border-white/10 hover:bg-black/60 text-white/80 hover:text-white rounded-2xl transition-all shadow-2xl group"
                    title={isFullscreen ? "Thoát" : "Toàn màn hình"}
                >
                    <Icon name={isFullscreen ? "x-mark" : "arrows-expand"} className="w-5 h-5 group-hover:scale-110 transition-transform" />
                </button>
            </div>
            
            {/* Interaction Hint Overlay */}
            <div className="absolute bottom-10 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-2 pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-500">
                <div className="bg-black/60 backdrop-blur-md px-6 py-2.5 rounded-full border border-white/10 flex items-center gap-4">
                    <div className="flex items-center gap-2">
                        <Icon name="cursor-arrow-rays" className="w-3.5 h-3.5 text-indigo-400" />
                        <span className="text-[10px] font-black text-white/80 uppercase tracking-widest">Kéo để xoay</span>
                    </div>
                    <div className="w-px h-3 bg-white/20"></div>
                    <div className="flex items-center gap-2">
                        <Icon name="magnifying-glass-plus" className="w-3.5 h-3.5 text-indigo-400" />
                        <span className="text-[10px] font-black text-white/80 uppercase tracking-widest">Cuộn để zoom</span>
                    </div>
                </div>
            </div>

            {/* Visual Polish - Vignette */}
            <div className="absolute inset-0 pointer-events-none shadow-[inset_0_0_120px_rgba(0,0,0,0.5)]"></div>
        </div>
    );
};
