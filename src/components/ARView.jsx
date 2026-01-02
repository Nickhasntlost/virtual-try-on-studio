import React, { useEffect, useRef, useState } from 'react';
import { Hands } from '@mediapipe/hands';
import * as THREE from 'three';
import { ModelLoader } from '../utils/ModelLoader';
import { RingPlacer } from '../utils/RingPlacer';
import { OccluderManager } from '../utils/OccluderManager';

const ARView = ({ selectedRingPath, onBack }) => {
    const videoRef = useRef(null);
    const canvasRef = useRef(null);

    // Refs to hold instances so they persist across renders
    const requestRef = useRef();
    const handsRef = useRef(null);
    const sceneRef = useRef(null);
    const cameraRef = useRef(null);
    const rendererRef = useRef(null);
    const modelLoaderRef = useRef(null);
    const ringPlacerRef = useRef(null);
    const occluderManagerRef = useRef(null);

    // Smoothing variables
    const smoothedPos = useRef(new THREE.Vector3());
    const smoothedQuat = useRef(new THREE.Quaternion());

    useEffect(() => {
        // 1. Setup Three.js Scene
        const width = window.innerWidth;
        const height = window.innerHeight;

        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 1000);
        camera.position.z = 5;

        const renderer = new THREE.WebGLRenderer({
            canvas: canvasRef.current,
            alpha: true,
            antialias: true
        });
        renderer.setSize(width, height);
        renderer.setPixelRatio(window.devicePixelRatio);

        // Lights
        scene.add(new THREE.AmbientLight(0xffffff, 0.7));
        const dirLight = new THREE.DirectionalLight(0xffffff, 0.8);
        dirLight.position.set(2, 5, 5);
        scene.add(dirLight);

        // 2. Initialize Helpers
        const modelLoader = new ModelLoader(scene);
        // Load the user-selected ring immediately
        if (selectedRingPath) {
            modelLoader.loadGLB(selectedRingPath);
        }

        const ringPlacer = new RingPlacer();
        const occluderManager = new OccluderManager(scene);
        

        // Store refs
        sceneRef.current = scene;
        cameraRef.current = camera;
        rendererRef.current = renderer;
        modelLoaderRef.current = modelLoader;
        ringPlacerRef.current = ringPlacer;
        occluderManagerRef.current = occluderManager;

        // 3. Define Coordinate Mapper (Needs access to videoRef)
        const toWorld = (lm) => {
            const video = videoRef.current;
            if (!video || !video.videoWidth) return new THREE.Vector3();

            const screenW = window.innerWidth;
            const screenH = window.innerHeight;
            const videoW = video.videoWidth;
            const videoH = video.videoHeight;

            // Aspect Ratio Correction
            const screenAspect = screenW / screenH;
            const videoAspect = videoW / videoH;
            let scale, offsetX, offsetY;

            if (screenAspect > videoAspect) {
                scale = screenW / videoW;
                offsetX = 0;
                offsetY = (screenH - videoH * scale) / 2;
            } else {
                scale = screenH / videoH;
                offsetX = (screenW - videoW * scale) / 2;
                offsetY = 0;
            }

          //const screenX = lm.x * videoW * scale + offsetX;
            const screenX = (1 - lm.x) * videoW * scale + offsetX;
            const screenY = lm.y * videoH * scale + offsetY;

            const ndcX = (screenX / screenW) * 2 - 1;
            const ndcY = -(screenY / screenH) * 2 + 1;

            const vector = new THREE.Vector3(ndcX, ndcY, 0.5);
            vector.unproject(camera);

            const dir = vector.sub(camera.position).normalize();
            const distance = -camera.position.z / dir.z;
            const pos = camera.position.clone().add(dir.multiplyScalar(distance));

            const Z_DEPTH_SCALE = 3.0;
            pos.z += -lm.z * Z_DEPTH_SCALE;

            return pos;
        };

        // Inject toWorld into window for RingPlacer (legacy compatibility)
        // Ideally, rewrite RingPlacer to accept this function as an argument
        window.toWorld = toWorld;

        // 4. MediaPipe Results Handler
        const onResults = (results) => {
            if (!results.multiHandLandmarks || results.multiHandLandmarks.length === 0) {
                modelLoader.hide();
                occluderManager.hide();
                return;
            }

            const landmarks = results.multiHandLandmarks[0];
            const handedness = results.multiHandedness && results.multiHandedness[0]
                ? results.multiHandedness[0].label : "Right";
            const isLeftHand = handedness === "Left";

            // Update Ring Logic
            const ringTransform = ringPlacer.update(landmarks);

            if (ringTransform.visible) {
                // Smoothing
                smoothedPos.current.lerp(ringTransform.position, 0.6);
                smoothedQuat.current.slerp(ringTransform.quaternion, 0.4);
                const currentScale = ringTransform.scale;

                // Update Mesh
                modelLoader.update(smoothedPos.current, smoothedQuat.current, currentScale);

                // Occluder Logic
                if (modelLoader.currentMesh) {
                    modelLoader.currentMesh.updateMatrixWorld(true);
                    const ringBox = new THREE.Box3().setFromObject(modelLoader.currentMesh);
                    const ringGeometricCenter = ringBox.getCenter(new THREE.Vector3());
                    const occluderPos = ringGeometricCenter.clone();

                    // Calculate occlusion logic (simplified from your main.js)
                    const ringSize = new THREE.Vector3();
                    ringBox.getSize(ringSize);
                    let ringRadius = Math.max(ringSize.x, ringSize.z) / 2;
                    if (ringRadius < 0.001) ringRadius = 0.125 * currentScale;

                    const viewVector = new THREE.Vector3().subVectors(ringGeometricCenter, camera.position);
                    const ringPlaneNormal = ringTransform.boneDir.clone().normalize();

                    const projection = viewVector.clone().sub(
                        ringPlaneNormal.clone().multiplyScalar(viewVector.dot(ringPlaneNormal))
                    );

                    if (projection.lengthSq() > 0.0001) {
                        occluderPos.add(projection.normalize().multiplyScalar(ringRadius));
                    }

                    occluderManager.update(
                        occluderPos,
                        smoothedQuat.current,
                        currentScale,
                        ringTransform.palmNormal,
                        ringTransform.boneDir,
                        isLeftHand,
                        ringBox
                    );
                }
            } else {
                modelLoader.hide();
                occluderManager.hide();
            }
        };

        // 5. Initialize MediaPipe Hands
        const hands = new Hands({
            locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`,
        });
        hands.setOptions({
            maxNumHands: 1,
            modelComplexity: 1,
            minDetectionConfidence: 0.7,
            minTrackingConfidence: 0.7,
        });
        hands.onResults(onResults);
        handsRef.current = hands;

        // 6. Start Camera
        const setupCamera = async () => {
            if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
                const stream = await navigator.mediaDevices.getUserMedia({
                    video: { width: 1920, height: 1080 }
                });
                if (videoRef.current) {
                    videoRef.current.srcObject = stream;
                    videoRef.current.onloadeddata = () => {
                        videoRef.current.play();
                        sendToMediaPipe();
                    };
                }
            }
        };

        const sendToMediaPipe = async () => {
            if (videoRef.current && handsRef.current) {
                if (videoRef.current.readyState >= 2) { // HAVE_CURRENT_DATA
                    await handsRef.current.send({ image: videoRef.current });
                }
            }
            requestRef.current = requestAnimationFrame(sendToMediaPipe);
        };

        // 7. Animation Loop (Renderer)
        const animate = () => {
            if (rendererRef.current && sceneRef.current && cameraRef.current) {
                rendererRef.current.render(sceneRef.current, cameraRef.current);
            }
            requestAnimationFrame(animate);
        };

        setupCamera();
        animate();

        // 8. Cleanup
        return () => {
            cancelAnimationFrame(requestRef.current);
            if (handsRef.current) handsRef.current.close();

            // Stop camera stream
            if (videoRef.current && videoRef.current.srcObject) {
                const tracks = videoRef.current.srcObject.getTracks();
                tracks.forEach(track => track.stop());
            }

            // Clean Three.js
            if (rendererRef.current) {
                rendererRef.current.dispose();
            }
        };
    }, [selectedRingPath]); // Re-run if path changes, mostly runs once

    return (
        <div style={{ position: 'relative', width: '100vw', height: '100vh', overflow: 'hidden' }}>
            {/* Hidden Video for processing */}
            <video
                ref={videoRef}
                style={{
                    position: 'absolute',
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                    transform: 'scaleX(1)', // Mirror effect
                    zIndex: 1
                }}
                playsInline
                muted
            />

            {/* Three.js Canvas */}
            <canvas
                ref={canvasRef}
                style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    width: '100%',
                    height: '100%',
                    zIndex: 2,
                    pointerEvents: 'none' // Click through to buttons if needed
                }}
            />

            {/* Back Button */}
            <button
                onClick={onBack}
                style={{
                    position: 'absolute',
                    top: '20px',
                    left: '20px',
                    zIndex: 10,
                    padding: '10px 20px',
                    fontSize: '16px',
                    cursor: 'pointer'
                }}
            >
                ← Change Ring
            </button>
        </div>
    );
};

export default ARView;