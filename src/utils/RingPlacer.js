import * as THREE from 'three';

export class RingPlacer {
    constructor() {
        // Configuration
        this.selectedFinger = 3; // Ring Finger (MediaPipe index base: 13)
        this.selectedSection = 0; // Proximal (Base of finger)

        // Offsets (Tweak these to fit your specific 3D model)
        this.positionOffset = new THREE.Vector3(0, 0, 0);
        this.rotationOffset = new THREE.Euler(Math.PI / 2, 0, 0); // Rotate 90 deg if ring is standing up
        this.scaleMultiplier = 1.0;

        // Smoothing variables (reduces jitter)
        this.smoothPos = new THREE.Vector3();
        this.smoothQuat = new THREE.Quaternion();
        this.smoothScale = 1.0;
        this.palmNormal = new THREE.Vector3(0, 0, 1); // Store palm normal
        this.boneDir = new THREE.Vector3(0, 1, 0); // Store bone direction
        this.alpha = 0.6; // Higher = faster tracking, Lower = smoother

        this.isVisible = false;
    }

    update(landmarks) {
        if (!landmarks || landmarks.length === 0) {
            this.isVisible = false;
            return this.getTransform();
        }

        // 1. Get Key Landmarks
        const indices = this.getLandmarkIndices();
        const startLM = landmarks[indices.start]; // MCP (Knuckle)
        const endLM = landmarks[indices.end];     // PIP (Middle Joint)

        // Helper landmarks for rotation stability
        const wristLM = landmarks[0];
        const indexLM = landmarks[5];
        const pinkyLM = landmarks[17];

        if (!window.toWorld) return this.getTransform();

        // 2. Convert to 3D World Space
        const startPos = window.toWorld(startLM);
        const endPos = window.toWorld(endLM);
        const wristPos = window.toWorld(wristLM);
        const indexPos = window.toWorld(indexLM);
        const pinkyPos = window.toWorld(pinkyLM);

        // 3. Calculate Position (Midpoint of the phalanx)
        const targetPos = new THREE.Vector3().lerpVectors(startPos, endPos, 0.4);
        targetPos.add(this.positionOffset);

        // 4. Calculate Rotation (The "LookAt" Logic)
        // Vector A: Direction of the finger bone
        const boneDir = new THREE.Vector3().subVectors(endPos, startPos).normalize();

        // Vector B: The Palm Normal (Vector sticking out of the palm)
        // Calculated by crossing (Index->Wrist) and (Pinky->Wrist)
        const v1 = new THREE.Vector3().subVectors(indexPos, wristPos);
        const v2 = new THREE.Vector3().subVectors(pinkyPos, wristPos);
        const palmNormal = new THREE.Vector3().crossVectors(v1, v2).normalize();

        // Construct Basis Axes for the Ring
        // Y-axis: Aligns with the finger bone
        const yAxis = boneDir.clone();
        // X-axis: Perpendicular to bone and palm normal (Side of finger)
        const xAxis = new THREE.Vector3().crossVectors(boneDir, palmNormal).normalize();
        // Z-axis: Perpendicular to X and Y (Top of finger)
        const zAxis = new THREE.Vector3().crossVectors(xAxis, yAxis).normalize();

        // Create Rotation Matrix
        const rotMatrix = new THREE.Matrix4().makeBasis(xAxis, yAxis, zAxis);
        const targetQuat = new THREE.Quaternion().setFromRotationMatrix(rotMatrix);

        // Apply manual offsets
        const offsetQuat = new THREE.Quaternion().setFromEuler(this.rotationOffset);
        targetQuat.multiply(offsetQuat);

        // 5. Calculate Scale (Based on bone length)
        const boneLength = startPos.distanceTo(endPos);
        // Heuristic: Finger thickness is roughly related to bone length
        const targetScale = boneLength * 2.3 * this.scaleMultiplier;

        // 6. Apply Smoothing (Lerp)
        if (!this.isVisible) {
            // First frame shown, snap instantly
            this.smoothPos.copy(targetPos);
            this.smoothQuat.copy(targetQuat);
            this.smoothScale = targetScale;
            this.palmNormal.copy(palmNormal);
            this.boneDir.copy(boneDir);
        } else {
            this.smoothPos.lerp(targetPos, this.alpha);
            this.smoothQuat.slerp(targetQuat, this.alpha);
            this.smoothScale = THREE.MathUtils.lerp(this.smoothScale, targetScale, this.alpha);
            // Smooth palm normal as well
            this.palmNormal.lerp(palmNormal, this.alpha).normalize();
            // Smooth bone direction
            this.boneDir.lerp(boneDir, this.alpha).normalize();
        }

        this.isVisible = true;

        return this.getTransform();
    }

    getTransform() {
        return {
            position: this.smoothPos,
            quaternion: this.smoothQuat,
            scale: this.smoothScale,
            palmNormal: this.palmNormal,
            boneDir: this.boneDir,
            visible: this.isVisible
        };
    }

    getLandmarkIndices() {
        // MediaPipe Hands Indices:
        // Thumb: 1-2-3-4
        // Index: 5-6-7-8
        // Middle: 9-10-11-12
        // Ring: 13-14-15-16
        // Pinky: 17-18-19-20

        // Default to Ring Finger (13) -> Proximal Phalanx (13 to 14)
        return { start: 13, end: 14 };
    }
}