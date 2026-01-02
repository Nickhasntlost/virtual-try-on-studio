import * as THREE from 'three';

export class OccluderManager {
    constructor(scene) {
        this.scene = scene;

        // Configuration
        this.enabled = true; // Set to false to disable occluder
        this.debugMode = false; // Set to true to make occluder visible (red wireframe)

        // Rotation offset - trying negative Z-axis rotation to align parallel to bone
        // Cylinder should match the angle of the green MediaPipe line
        this.rotationOffset = new THREE.Euler(0, 0, -Math.PI / 2); // -90 degrees around Z-axis

        // Occluder sizing ratios (relative to ring bounding box)
        // Adjust these to change occluder size relative to ring
        this.radiusRatio = 0.4; // Occluder radius = (ringWidth + ringDepth) / 2 * radiusRatio
        this.heightRatio = 0.7; // Occluder height = ringHeight * heightRatio
        this.radialSegments = 32;

        // Position bias (offset in world units)
        // Increased to 0.08 for significant separation to ensure opposite-side placement
        this.positionBias = new THREE.Vector3(0, 0, 0.1);

        // Scale multipliers (initialized to defaults)
        this.scaleX = 0.04;
        this.scaleY = 0.18;
        this.scaleZ = 0.04;

        // Create occluder mesh
        this.createOccluder();
    }

    createOccluder() {
        // Create cylinder geometry with placeholder dimensions
        // Will be scaled dynamically based on ring size in update()
        const geometry = new THREE.CylinderGeometry(
            1, // radiusTop (placeholder)
            1, // radiusBottom (placeholder)
            1, // height (placeholder)
            this.radialSegments
        );

        // Optional: Rotate geometry if needed
        // geometry.rotateX(Math.PI / 3);

        // Create material
        const material = new THREE.MeshBasicMaterial({
            color: 0xff0000,
            wireframe: false, // User requested no lines
            transparent: true,
            opacity: 0.4, // Semi-transparent for better visibility
            colorWrite: this.debugMode, // Only visible if debug mode is on
            depthWrite: true // Always write to depth buffer for occlusion
        });

        // Create mesh
        this.mesh = new THREE.Mesh(geometry, material);
        this.mesh.renderOrder = 1; // Render before the ring
        this.mesh.visible = false;

        // Add to scene
        this.scene.add(this.mesh);

        console.log(`[OccluderManager] Created occluder (enabled: ${this.enabled}, debug: ${this.debugMode})`);
    }

    /**
     * Update occluder position, rotation, and scale to match the ring
     * @param {THREE.Vector3} position - Position of the ring
     * @param {THREE.Quaternion} quaternion - Rotation of the ring (not used directly anymore)
     * @param {number} scale - Scale of the ring
     * @param {THREE.Vector3} palmNormal - Optional palm normal vector for flip detection
     * @param {THREE.Vector3} boneDir - Bone direction vector for cylinder alignment
     * @param {boolean} isLeftHand - Whether the detected hand is left hand
     * @param {THREE.Box3} ringBoundingBox - Optional bounding box of the ring for size calculation
     */
    update(position, quaternion, scale, palmNormal = null, boneDir = null, isLeftHand = false, ringBoundingBox = null) {
        if (!this.enabled || !this.mesh) return;

        // Center of occluder always matches center of ring - no bias/offset
        this.mesh.position.copy(position);

        // Construct rotation to align cylinder's Y-axis with bone direction
        if (boneDir) {
            // Cylinder's Y-axis should align with the bone direction
            const yAxis = boneDir.clone().normalize();

            // X-axis perpendicular to Y and world up (or camera direction)
            const worldUp = new THREE.Vector3(0, 1, 0);
            let xAxis = new THREE.Vector3().crossVectors(worldUp, yAxis);

            // If yAxis is parallel to worldUp, use different reference
            if (xAxis.lengthSq() < 0.001) {
                xAxis = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 0, 1), yAxis);
            }
            xAxis.normalize();

            // Z-axis perpendicular to X and Y
            const zAxis = new THREE.Vector3().crossVectors(xAxis, yAxis).normalize();

            // Reconstruct X to ensure orthogonality
            xAxis.crossVectors(yAxis, zAxis).normalize();

            // Create rotation matrix from basis vectors
            const rotMatrix = new THREE.Matrix4().makeBasis(xAxis, yAxis, zAxis);
            this.mesh.quaternion.setFromRotationMatrix(rotMatrix);
        } else {
            // Fallback: use ring's rotation with offset (old behavior)
            const baseRotation = new THREE.Euler().setFromQuaternion(quaternion);
            const finalRotation = new THREE.Euler(
                baseRotation.x + this.rotationOffset.x,
                baseRotation.y + this.rotationOffset.y,
                baseRotation.z + this.rotationOffset.z,
                baseRotation.order
            );
            this.mesh.quaternion.setFromEuler(finalRotation);
        }

        // Calculate occluder size based on ring bounding box
        if (ringBoundingBox) {
            const ringSize = new THREE.Vector3();
            ringBoundingBox.getSize(ringSize);

            // Calculate occluder dimensions based on ring size and ratios
            const occluderRadius = (ringSize.x + ringSize.z) / 2 * this.radiusRatio;
            const occluderHeight = ringSize.y * this.heightRatio;

            // Apply dynamic scale
            this.mesh.scale.set(occluderRadius, occluderHeight, occluderRadius);
        } else {
            // Fallback to using the finger scale if no bounding box provided
            this.mesh.scale.set(scale * 0.04, scale * 0.18, scale * 0.04);
        }

        // Make visible
        if (!this.mesh.visible) {
            this.mesh.visible = true;
            const pos = this.mesh.position;
            console.log(`[OccluderManager] Occluder now visible (centered with ring):`, {
                x: pos.x.toFixed(3),
                y: pos.y.toFixed(3),
                z: pos.z.toFixed(3),
                note: 'Center matches ring exactly',
                scale: scale.toFixed(3),
                scaleX: (scale * this.scaleX).toFixed(3),
                scaleY: (scale * this.scaleY).toFixed(3),
                scaleZ: (scale * this.scaleZ).toFixed(3),
                debugMode: this.debugMode,
                colorWrite: this.mesh.material.colorWrite
            });
        }
    }

    /**
     * Hide the occluder
     */
    hide() {
        if (this.mesh) {
            this.mesh.visible = false;
        }
    }

    /**
     * Enable or disable the occluder
     * @param {boolean} enabled 
     */
    setEnabled(enabled) {
        this.enabled = enabled;
        if (!enabled && this.mesh) {
            this.mesh.visible = false;
        }
        console.log(`[OccluderManager] Occluder ${enabled ? 'enabled' : 'disabled'}`);
    }

    /**
     * Enable or disable debug mode (makes occluder visible)
     * @param {boolean} debug 
     */
    setDebugMode(debug) {
        this.debugMode = debug;
        if (this.mesh && this.mesh.material) {
            this.mesh.material.colorWrite = debug;
            // When in debug mode, be transparent (red glass). 
            // When in occlusion mode (not debug), be SOLID (opaque) to ensure depth is written correctly 
            // for the opaque ring to check against.
            this.mesh.material.transparent = debug;
            this.mesh.material.opacity = debug ? 0.4 : 1.0;
            this.mesh.material.needsUpdate = true;
        }
        console.log(`[OccluderManager] Debug mode ${debug ? 'ON' : 'OFF'}`);
    }

    /**
     * Update scale multipliers
     * @param {number} scaleX 
     * @param {number} scaleY 
     * @param {number} scaleZ 
     */
    setScaleMultipliers(scaleX, scaleY, scaleZ) {
        this.scaleX = scaleX;
        this.scaleY = scaleY;
        this.scaleZ = scaleZ;
        console.log(`[OccluderManager] Scale multipliers updated: X=${scaleX}, Y=${scaleY}, Z=${scaleZ}`);
    }

    /**
     * Set position bias/offset
     * @param {THREE.Vector3} bias 
     */
    setPositionBias(bias) {
        this.positionBias.copy(bias);
        console.log(`[OccluderManager] Position bias updated:`, bias);
    }

    /**
     * Set rotation offset to adjust perpendicular orientation
     * @param {THREE.Euler} offset 
     */
    setRotationOffset(offset) {
        this.rotationOffset.copy(offset);
        console.log(`[OccluderManager] Rotation offset updated:`, {
            x: offset.x,
            y: offset.y,
            z: offset.z
        });
    }

    /**
     * Dispose of resources
     */
    dispose() {
        if (this.mesh) {
            this.scene.remove(this.mesh);
            this.mesh.geometry.dispose();
            this.mesh.material.dispose();
            this.mesh = null;
        }
    }
}
