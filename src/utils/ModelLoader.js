import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader';

export class ModelLoader {
    constructor(scene) {
        this.scene = scene;
        this.currentMesh = null;
        this.baseScale = 1.0; // Stores the normalization scale
        this.loader = new GLTFLoader();

        // Manual Adjustment Offsets
        this.manualScale = 1.0;
        this.manualPosOffset = new THREE.Vector3(0, 0, 0);
        this.manualRotOffset = new THREE.Euler(0, 0, 0);

        // Cache the default ring geometry/material so we don't recreate it
        this.ringGeo = new THREE.TorusGeometry(0.1, 0.025, 30, 100);
        this.ringMat = new THREE.MeshPhysicalMaterial({
            color: 0xffd700,
            metalness: 0.8,
            roughness: 0.2,
            clearcoat: 1.0
        });

        // Initialize with default ring
        this.loadDefaultRing();
        this.loadGLB('../assets/models/ring.glb');
    }

    loadDefaultRing() {
        this.clearCurrentModel();
        this.baseScale = 1.0; // Default ring is already perfect size

        const mesh = new THREE.Mesh(this.ringGeo, this.ringMat);
        mesh.renderOrder = 2;
        this.scene.add(mesh);
        this.currentMesh = mesh;
        this.currentMesh.visible = false;

        console.log("Switched to Default Ring");
    }

    loadGLB(url) {
        console.log(`[ModelLoader] Attempting to load GLB: ${url}`);

        this.loader.load(
            url,
            // Success callback
            (gltf) => {
                console.log(`[ModelLoader] ✓ GLB loaded successfully: ${url}`);
                this.clearCurrentModel();

                const model = gltf.scene;

                // 1. Normalize based on Reference Ring Inner Diameter
                this.normalizeToReferenceRing(model);

                // 2. Fix Orientation
                // Many CAD models are Y-up (lying flat when imported to Z-up Three.js default)
                // Initial common fix: Rotate X to upright
                model.rotation.x = Math.PI / 2;

                // Center the model pivot
                // Recalculate box after scale/rotation (though scale is uniform)
                const box = new THREE.Box3().setFromObject(model);
                const center = box.getCenter(new THREE.Vector3());

                // Adjust geometry or children to center them visually
                model.traverse((child) => {
                    if (child.isMesh) {
                        // child.position.sub(center); // Use with caution if localized transforms exist

                        // Fix Materials (Depth Write issues)
                        if (child.material) {
                            // Disable depthWrite to prevent self-occlusion artifacts or flickering
                            // especially if the model interacts complexly with the occluder
                            child.material.depthWrite = true;
                        }
                    }
                });

                model.renderOrder = 2;
                this.scene.add(model);
                this.currentMesh = model;

                // Removed automatic visibility to ensure update() handles it first
                this.currentMesh.visible = false;

                console.log(`[ModelLoader] ✓ GLB model ready. BaseScale: ${this.baseScale.toFixed(4)}`);
            },
            // Progress callback
            (progress) => {
                if (progress.lengthComputable) {
                    const percentComplete = (progress.loaded / progress.total) * 100;
                    console.log(`[ModelLoader] Loading progress: ${percentComplete.toFixed(1)}%`);
                }
            },
            // Error callback
            (error) => {
                console.error(`[ModelLoader] ✗ Failed to load GLB: ${url}`, error);
                console.warn(`[ModelLoader] Falling back to default ring`);

                // Fallback to default ring if GLB fails
                this.loadDefaultRing();
            }
        );
    }

    clearCurrentModel() {
        if (this.currentMesh) {
            this.scene.remove(this.currentMesh);
            // If it's a GLB, we might want to dispose geometries/materials to avoid leaks
            // But for simple switching, scene.remove is the visual step
            this.currentMesh = null;
        }
    }

    update(position, quaternion, scale) {
        if (!this.currentMesh) {
            console.warn('[ModelLoader] update() called but currentMesh is null');
            return;
        }

        // 1. Position: Base Position + Manual Offset
        // Note: Ideally, offset should be relative to hand rotation, but global offset is easier for simple tweaks
        // Let's try applying local offset if possible. 
        // For now, global addition is simplest:
        const adjustedPos = position.clone().add(this.manualPosOffset);
        this.currentMesh.position.copy(adjustedPos);

        // 2. Rotation: Base Rotation * Manual Rotation
        const manualQuat = new THREE.Quaternion().setFromEuler(this.manualRotOffset);
        const adjustedQuat = quaternion.clone().multiply(manualQuat);
        this.currentMesh.quaternion.copy(adjustedQuat);

        // 3. Scale: Base Scale * Global Ring Scale * Manual Multiplier
        const finalScale = scale * this.baseScale * this.manualScale;
        this.currentMesh.scale.set(finalScale, finalScale, finalScale);

        if (!this.currentMesh.visible) {
            this.currentMesh.visible = true;
            console.log(`[ModelLoader] ✓ Ring now visible at position:`, {
                x: adjustedPos.x.toFixed(3),
                y: adjustedPos.y.toFixed(3),
                z: adjustedPos.z.toFixed(3),
                scale: finalScale.toFixed(3)
            });
        }
    }

    hide() {
        if (this.currentMesh) {
            this.currentMesh.visible = false;
        }
    }

    /**
     * Get the geometric center of the ring in world space
     * This accounts for the model's rotation, scale, and any offsets
     * @returns {THREE.Vector3} The world-space center of the ring
     */
    getGeometricCenter() {
        if (!this.currentMesh || !this.currentMesh.visible) {
            return this.currentMesh ? this.currentMesh.position.clone() : new THREE.Vector3();
        }

        // Update the world matrix to ensure all transformations are applied
        this.currentMesh.updateMatrixWorld(true);

        // Calculate the bounding box in world space
        const box = new THREE.Box3().setFromObject(this.currentMesh);
        const center = box.getCenter(new THREE.Vector3());

        return center;
    }

    normalizeToReferenceRing(model) {
        // --- CONSTANTS FROM DEFAULT RING ---
        // geometry = new THREE.TorusGeometry(0.1, 0.025, ...);
        // Outer Radius = 0.1 + 0.025 = 0.125
        // Outer Diameter = 0.125 * 2 = 0.25
        const REF_OUTER_DIAMETER = 0.25;

        // Measure the model
        const box = new THREE.Box3().setFromObject(model);
        const size = box.getSize(new THREE.Vector3());

        // Use the LARGEST dimension as the diameter (handles any orientation)
        const modelOuterDiameter = Math.max(size.x, size.y, size.z);

        if (modelOuterDiameter > 0) {
            const scaleFactor = REF_OUTER_DIAMETER / modelOuterDiameter;

            // STORE THE BASE SCALE for use in update()
            this.baseScale = scaleFactor;

            console.log(`[ModelLoader] Normalized Ring Scale:
            Ref Outer Diameter: ${REF_OUTER_DIAMETER.toFixed(4)}
            Model Outer Diameter: ${modelOuterDiameter.toFixed(4)}
            Base Scale Factor: ${this.baseScale.toFixed(4)}`);
        } else {
            console.warn("[ModelLoader] Could not determine model outer diameter (size is 0)");
            this.baseScale = 1.0;
        }
    }

    // --- MANUAL ADJUSTMENTS ---
    setManualScale(s) {
        this.manualScale = s;
    }

    setManualOffsets(posOffset, rotOffset) {
        // posOffset is a THREE.Vector3, rotOffset is a THREE.Euler
        this.manualPosOffset.copy(posOffset);
        this.manualRotOffset.copy(rotOffset);
    }
}
