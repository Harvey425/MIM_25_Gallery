import { useState, useMemo, useRef, useEffect } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, Image, Environment } from '@react-three/drei';
import * as THREE from 'three';
import { motion, AnimatePresence } from 'framer-motion';
import './App.css';
import photosData from './photos.json';
import { pinyin } from 'pinyin-pro';

import { useProgress } from '@react-three/drei';

function LoadingScreen() {
    const { progress } = useProgress();
    return (
        <motion.div
            initial={{ opacity: 1 }}
            animate={{ opacity: progress === 100 ? 0 : 1 }}
            transition={{ duration: 0.5 }}
            style={{
                position: 'fixed',
                top: 0,
                left: 0,
                width: '100%',
                height: '100%',
                background: '#fff',
                zIndex: 1000,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                pointerEvents: progress === 100 ? 'none' : 'auto'
            }}
        >
            <div style={{ fontSize: '2rem', fontWeight: '300', color: '#333', marginBottom: '20px' }}>
                MIM 25 Gallery
            </div>
            <div style={{ width: '200px', height: '2px', background: '#eee', borderRadius: '2px' }}>
                <motion.div
                    style={{ height: '100%', background: '#333', borderRadius: '2px' }}
                    initial={{ width: 0 }}
                    animate={{ width: `${progress}%` }}
                />
            </div>
            <div style={{ marginTop: '10px', color: '#888', fontSize: '0.9rem' }}>
                {Math.round(progress)}%
            </div>
        </motion.div>
    );
}

console.log('App loaded, photosData:', photosData);

const aliases = {
    "karen": ["黎云卿"],
    "nikita": ["尼基塔", "唐昊"]
};

function PhotoCard({ photo, position, rotation, onClick, isHighlighted }) {
    const ref = useRef();
    const [hovered, setHover] = useState(false);

    useFrame((state, delta) => {
        if (ref.current) {
            ref.current.lookAt(0, 0, 0);
            ref.current.rotation.y += Math.PI;
        }

        // Scale effect: Highlighted takes precedence and is larger
        let targetScale = 1.2; // Default
        if (isHighlighted) {
            targetScale = 2.5; // Highlighted (larger)
        } else if (hovered) {
            targetScale = 1.8; // Hovered
        }

        ref.current.scale.lerp(new THREE.Vector3(targetScale, targetScale, 1), delta * 12);

        // Request re-render for demand frameloop
        state.invalidate();
    });

    return (
        <group position={position} rotation={rotation}>
            <Image
                ref={ref}
                url={photo.transSrc}
                transparent
                side={THREE.DoubleSide}
                onPointerOver={() => { setHover(true); document.body.style.cursor = 'pointer'; }}
                onPointerOut={() => { setHover(false); document.body.style.cursor = 'auto'; }}
                onClick={(e) => { e.stopPropagation(); onClick(photo.id); }}
                scale={[1.2, 1.2, 1]}
            />
        </group>
    );
}

function Sphere({ photos, onPhotoClick, isDragging, targetPhoto, highlightedId }) {
    const groupRef = useRef();
    const radius = 5;
    const count = photos.length;
    const { camera } = useThree();

    const cards = useMemo(() => {
        const temp = [];
        const phi = Math.PI * (3 - Math.sqrt(5));

        for (let i = 0; i < count; i++) {
            const y = 1 - (i / (count - 1)) * 2;
            const r = Math.sqrt(1 - y * y);
            const theta = phi * i;

            const x = Math.cos(theta) * r;
            const z = Math.sin(theta) * r;

            const position = new THREE.Vector3(x * radius, y * radius, z * radius);
            temp.push({ photo: photos[i], position });
        }
        return temp;
    }, [photos, count]);

    const phi = Math.PI * (3 - Math.sqrt(5));

    useFrame((state, delta) => {
        if (groupRef.current) {
            if (targetPhoto) {
                // Calculate target rotation to face camera
                const i = targetPhoto.id;
                const y = 1 - (i / (count - 1)) * 2;
                const r = Math.sqrt(1 - y * y);
                const theta = phi * i;
                const x = Math.cos(theta) * r;
                const z = Math.sin(theta) * r;

                // Local position of the target photo
                const targetVec = new THREE.Vector3(x, y, z).normalize();

                // Direction to camera in world space
                const camPos = camera.position.clone().normalize();

                // Calculate quaternion to rotate targetVec to camPos
                const targetQuaternion = new THREE.Quaternion();
                targetQuaternion.setFromUnitVectors(targetVec, camPos);

                // Smoothly rotate
                groupRef.current.quaternion.slerp(targetQuaternion, delta * 4);
            } else if (!isDragging) {
                // Auto-tumble
                groupRef.current.rotation.y += delta * 0.15;
                groupRef.current.rotation.x += delta * 0.05;
            }
        }
    });

    return (
        <group ref={groupRef}>
            {cards.map(({ photo, position }) => (
                <PhotoCard
                    key={photo.id}
                    photo={photo}
                    position={position}
                    onClick={onPhotoClick}
                    isHighlighted={highlightedId === photo.id}
                />
            ))}
        </group>
    );
}

function SearchBar({ onSearch, onCancel }) {
    const [query, setQuery] = useState('');
    const [results, setResults] = useState([]);
    const [isFocused, setIsFocused] = useState(false);

    const getPhotoName = (photo) => photo.src.split('/').pop().split('.')[0];

    // Helper function to get pinyin initials for sorting
    const getPinyinInitials = (name) => {
        try {
            return pinyin(name, { pattern: 'first', toneType: 'none', type: 'array' }).join('').toLowerCase();
        } catch (e) {
            return name.toLowerCase(); // Fallback to original name
        }
    };

    // Sort by pinyin initials A-Z
    const sortByPinyin = (photos) => {
        return [...photos].sort((a, b) => {
            const pinyinA = getPinyinInitials(getPhotoName(a));
            const pinyinB = getPinyinInitials(getPhotoName(b));
            return pinyinA.localeCompare(pinyinB);
        });
    };

    const filterPhotos = (val) => {
        if (!val.trim()) {
            return sortByPinyin(photosData);
        }
        const lowerVal = val.toLowerCase();

        const filtered = photosData.filter(p => {
            const name = getPhotoName(p);
            const lowerName = name.toLowerCase();

            // 1. Match Name (Substring)
            if (lowerName.includes(lowerVal)) return true;

            // 2. Match Aliases (Substring)
            const photoAliases = aliases[lowerName];
            if (photoAliases && photoAliases.some(alias => alias.includes(lowerVal))) return true;

            // 3. Match Pinyin (Prefix only, as requested)
            try {
                const pinyinInitials = pinyin(name, { pattern: 'first', toneType: 'none', type: 'array' }).join('').toLowerCase();
                const pinyinFull = pinyin(name, { toneType: 'none', type: 'array' }).join('').toLowerCase();

                if (pinyinInitials.startsWith(lowerVal)) return true;
                if (pinyinFull.startsWith(lowerVal)) return true;
            } catch (e) {
                // Ignore pinyin errors
            }

            return false;
        });

        // Always sort results by pinyin A-Z
        return sortByPinyin(filtered);
    };

    const handleInput = (e) => {
        const val = e.target.value;
        setQuery(val);
        setResults(filterPhotos(val));
    };

    const handleFocus = () => {
        setIsFocused(true);
        if (!query) {
            setResults(filterPhotos(''));
        }
    };

    const handleSelect = (photo) => {
        onSearch(photo);
        setQuery(getPhotoName(photo));
        setResults([]);
        setIsFocused(false);
    };

    const handleKeyDown = (e) => {
        if (e.key === 'Enter' && results.length > 0) {
            handleSelect(results[0]);
            e.target.blur();
        }
    };

    const handleClear = () => {
        setQuery('');
        setResults(filterPhotos(''));
        onCancel();
    };

    return (
        <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.8, delay: 0.5 }}
            style={{
                position: 'absolute',
                top: '180px',
                left: '40px',
                zIndex: 20,
                width: '420px',
                maxWidth: '80vw'
            }}
        >
            <div style={{
                position: 'relative',
                display: 'flex',
                alignItems: 'center',
                background: 'rgba(255, 255, 255, 0.6)',
                backdropFilter: 'blur(20px)',
                borderRadius: '20px',
                padding: '8px 16px',
                boxShadow: '0 4px 20px rgba(0,0,0,0.1)',
                border: '1px solid rgba(255,255,255,0.5)'
            }}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#666" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="11" cy="11" r="8"></circle>
                    <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                </svg>
                <input
                    type="text"
                    value={query}
                    onChange={handleInput}
                    onFocus={handleFocus}
                    onKeyDown={handleKeyDown}
                    placeholder="搜搜看吧"
                    style={{
                        border: 'none',
                        background: 'transparent',
                        outline: 'none',
                        marginLeft: '10px',
                        width: '100%',
                        fontSize: '16px',
                        color: '#333'
                    }}
                />
                {query && (
                    <button
                        onClick={handleClear}
                        style={{
                            border: 'none',
                            background: 'transparent',
                            color: '#999',
                            cursor: 'pointer',
                            padding: 0,
                            fontSize: '18px'
                        }}
                    >
                        ×
                    </button>
                )}
            </div>

            {results.length > 0 && isFocused && (
                <ul style={{
                    position: 'absolute',
                    top: '100%',
                    left: 0,
                    width: '100%',
                    background: 'rgba(255, 255, 255, 0.9)',
                    backdropFilter: 'blur(20px)',
                    borderRadius: '12px',
                    marginTop: '8px',
                    padding: '8px 0',
                    listStyle: 'none',
                    boxShadow: '0 10px 30px rgba(0,0,0,0.1)',
                    maxHeight: '40vh',
                    overflowY: 'auto'
                }}>
                    {results.map(photo => (
                        <li
                            key={photo.id}
                            onClick={() => handleSelect(photo)}
                            style={{
                                padding: '8px 16px',
                                cursor: 'pointer',
                                borderBottom: '1px solid rgba(0,0,0,0.05)',
                                fontSize: '14px',
                                color: '#333',
                                display: 'flex',
                                justifyContent: 'space-between'
                            }}
                            onMouseEnter={(e) => e.target.style.background = 'rgba(0,0,0,0.05)'}
                            onMouseLeave={(e) => e.target.style.background = 'transparent'}
                        >
                            <span>{getPhotoName(photo)}</span>
                            {aliases[getPhotoName(photo).toLowerCase()] && (
                                <span style={{ color: '#888', fontSize: '12px' }}>
                                    {aliases[getPhotoName(photo).toLowerCase()].join(', ')}
                                </span>
                            )}
                        </li>
                    ))}
                </ul>
            )}
        </motion.div>
    );
}

function CustomCursor() {
    const [mousePosition, setMousePosition] = useState({ x: 0, y: 0 });
    const [isPointer, setIsPointer] = useState(false);

    useEffect(() => {
        const mouseMove = (e) => {
            setMousePosition({ x: e.clientX, y: e.clientY });

            // Check if hovering over a clickable element
            const target = e.target;
            const computedStyle = window.getComputedStyle(target);
            if (
                target.tagName === 'BUTTON' ||
                target.tagName === 'A' ||
                target.closest('a') ||
                target.closest('button') ||
                computedStyle.cursor === 'pointer'
            ) {
                setIsPointer(true);
            } else {
                setIsPointer(false);
            }
        };

        window.addEventListener('mousemove', mouseMove);
        return () => window.removeEventListener('mousemove', mouseMove);
    }, []);

    return (
        <>
            {/* Main Dot */}
            <motion.div
                style={{
                    position: 'fixed',
                    top: 0,
                    left: 0,
                    x: mousePosition.x - 4, // Center the 8px dot
                    y: mousePosition.y - 4,
                    width: '8px',
                    height: '8px',
                    backgroundColor: isPointer ? '#ff0055' : '#333',
                    borderRadius: '50%',
                    pointerEvents: 'none',
                    zIndex: 9999,
                    mixBlendMode: 'difference'
                }}
                transition={{ type: 'tween', ease: 'backOut', duration: 0.1 }}
            />
            {/* Trailing Ring */}
            <motion.div
                animate={{
                    x: mousePosition.x - 20, // Center the 40px ring
                    y: mousePosition.y - 20,
                    scale: isPointer ? 1.5 : 1,
                    opacity: isPointer ? 0.8 : 0.4,
                    borderColor: isPointer ? '#ff0055' : '#333'
                }}
                transition={{ type: 'spring', stiffness: 150, damping: 15, mass: 0.1 }}
                style={{
                    position: 'fixed',
                    top: 0,
                    left: 0,
                    width: '40px',
                    height: '40px',
                    border: '2px solid #333',
                    borderRadius: '50%',
                    pointerEvents: 'none',
                    zIndex: 9998,
                    mixBlendMode: 'difference'
                }}
            />
        </>
    );
}

function App() {
    const [selectedId, setSelectedId] = useState(null);
    const [isDragging, setIsDragging] = useState(false);
    const [targetPhoto, setTargetPhoto] = useState(null);
    const [highlightedId, setHighlightedId] = useState(null);

    const isMobile = window.innerWidth < 768;
    const cameraZ = isMobile ? 22 : 14;

    const handleSearch = (photo) => {
        setTargetPhoto(photo);
        setHighlightedId(photo.id);
    };

    const handleCancelSearch = () => {
        setTargetPhoto(null);
        setHighlightedId(null);
    };

    return (
        <div style={{ width: '100vw', height: '100vh', background: '#ffffff', overflow: 'hidden', cursor: 'none' }}>
            <CustomCursor />
            <motion.header
                initial={{ opacity: 0, y: -20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.8 }}
                style={{
                    position: 'absolute',
                    top: '40px',
                    left: '40px',
                    zIndex: 10,
                    pointerEvents: 'none',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center'
                }}
            >
                <h1 className="gallery-title" style={{
                    fontWeight: '300',
                    margin: 0,
                    color: '#333',
                    fontSize: '3.5rem',
                    letterSpacing: '2px'
                }}>
                    MIM 25 Gallery
                </h1>
                <div style={{
                    color: '#666',
                    marginTop: '10px',
                    fontSize: '1.2rem',
                    letterSpacing: '1px',
                    fontWeight: '400',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px'
                }}>
                    <span>CREATOR</span>
                    <img
                        src="/creator.png"
                        alt="营销梦之队"
                        style={{ height: '40px', objectFit: 'contain' }}
                    />
                </div>
            </motion.header>

            <SearchBar onSearch={handleSearch} onCancel={handleCancelSearch} />

            {/* Performance Optimization: Cap DPR, demand-based rendering, flat shading */}
            <Canvas
                dpr={[1, 1.5]}
                camera={{ position: [0, 0, cameraZ], fov: 50 }}
                frameloop="demand"
                flat
                gl={{ antialias: false, powerPreference: 'high-performance' }}
            >
                <ambientLight intensity={0.5} />
                <Environment preset="city" />
                <Sphere
                    photos={photosData}
                    onPhotoClick={setSelectedId}
                    isDragging={isDragging}
                    targetPhoto={targetPhoto}
                    highlightedId={highlightedId}
                />
                <OrbitControls
                    enableZoom={true}
                    enablePan={false}
                    minDistance={8}
                    maxDistance={30}
                    onStart={() => { setIsDragging(true); setTargetPhoto(null); setHighlightedId(null); }}
                    onEnd={() => setIsDragging(false)}
                />
            </Canvas>

            <LoadingScreen />
            <AnimatePresence>
                {selectedId !== null && (
                    <motion.div
                        className="modal-backdrop"
                        initial={{ opacity: 0, backdropFilter: "blur(0px)" }}
                        animate={{ opacity: 1, backdropFilter: "blur(8px)" }}
                        exit={{ opacity: 0, backdropFilter: "blur(0px)" }}
                        transition={{ duration: 0.4 }}
                        onClick={() => setSelectedId(null)}
                        style={{
                            position: 'fixed',
                            top: 0,
                            left: 0,
                            width: '100%',
                            height: '100%',
                            background: 'rgba(255, 255, 255, 0.85)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            zIndex: 100,
                        }}
                    >
                        {photosData.map((photo) => {
                            if (photo.id === selectedId) {
                                return (
                                    <motion.div
                                        layoutId={`card-${photo.id}`}
                                        key={photo.id}
                                        className="modal-card"
                                        onClick={(e) => e.stopPropagation()}
                                        initial={{ scale: 0.8, opacity: 0, y: 20 }}
                                        animate={{ scale: 1, opacity: 1, y: 0 }}
                                        exit={{ scale: 0.8, opacity: 0, y: 20 }}
                                        transition={{
                                            type: "spring",
                                            mass: 0.5,
                                            stiffness: 100,
                                            damping: 15
                                        }}
                                        style={{
                                            position: 'relative',
                                            boxShadow: '0 40px 80px rgba(0,0,0,0.15)',
                                            borderRadius: '8px',
                                            overflow: 'hidden',
                                            background: 'white'
                                        }}
                                    >
                                        <img
                                            src={photo.src}
                                            alt={photo.alt}
                                            style={{
                                                width: 'auto',
                                                height: 'auto',
                                                maxWidth: '100%',
                                                maxHeight: '85vh',
                                                display: 'block'
                                            }}
                                        />

                                        {/* Download Button */}
                                        <a
                                            href={photo.downloadSrc}
                                            download
                                            onClick={(e) => e.stopPropagation()}
                                            style={{
                                                position: 'absolute',
                                                top: '20px',
                                                left: '20px',
                                                background: 'rgba(0,0,0,0.1)',
                                                color: '#333',
                                                border: 'none',
                                                borderRadius: '50%',
                                                width: '40px',
                                                height: '40px',
                                                cursor: 'pointer',
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                fontSize: '20px',
                                                transition: 'background 0.2s',
                                                textDecoration: 'none'
                                            }}
                                            onMouseEnter={(e) => e.target.style.background = 'rgba(0,0,0,0.2)'}
                                            onMouseLeave={(e) => e.target.style.background = 'rgba(0,0,0,0.1)'}
                                            title="Download"
                                        >
                                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                                                <polyline points="7 10 12 15 17 10"></polyline>
                                                <line x1="12" y1="15" x2="12" y2="3"></line>
                                            </svg>
                                        </a>

                                        {/* Close Button */}
                                        <button
                                            onClick={() => setSelectedId(null)}
                                            style={{
                                                position: 'absolute',
                                                top: '20px',
                                                right: '20px',
                                                background: 'rgba(0,0,0,0.1)',
                                                color: '#333',
                                                border: 'none',
                                                borderRadius: '50%',
                                                width: '40px',
                                                height: '40px',
                                                cursor: 'pointer',
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                fontSize: '24px',
                                                transition: 'background 0.2s'
                                            }}
                                            onMouseEnter={(e) => e.target.style.background = 'rgba(0,0,0,0.2)'}
                                            onMouseLeave={(e) => e.target.style.background = 'rgba(0,0,0,0.1)'}
                                        >
                                            ×
                                        </button>
                                    </motion.div>
                                );
                            }
                            return null;
                        })}
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}

export default App;
