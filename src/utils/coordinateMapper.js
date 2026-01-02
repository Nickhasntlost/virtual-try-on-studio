/**
 * Coordinate Mapping Utilities
 * Converts MediaPipe 2D normalized coordinates to Three.js 3D world space
 */

/**
 * Convert MediaPipe normalized landmark to Three.js world coordinates
 * @param {Object} landmark - MediaPipe landmark {x, y, z}
 * @param {HTMLVideoElement} videoSource - Source video element
 * @param {THREE.Camera} camera - Three.js camera
 * @param {number} zDepthScale - Scale factor for Z-depth (default: 3.0)
 * @returns {THREE.Vector3} World position
 */
export function landmarkToWorld(landmark, videoSource, camera, zDepthScale = 3.0) {
    // 1. Get dimensions
    const screenW = window.innerWidth;
    const screenH = window.innerHeight;
    const videoW = videoSource.videoWidth;
    const videoH = videoSource.videoHeight;

    if (!videoW || !videoH) return new THREE.Vector3();

    // 2. Calculate aspect ratio corrections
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

    // 3. Map Normalized (0-1) to Screen Coordinates
    const screenX = landmark.x * videoW * scale + offsetX;
    const screenY = landmark.y * videoH * scale + offsetY;

    // 4. Map Screen to NDC (-1 to +1)
    const ndcX = (screenX / screenW) * 2 - 1;
    const ndcY = -(screenY / screenH) * 2 + 1;

    // 5. Unproject to 3D Plane
    // Project into the scene at a fixed Z depth to get X/Y correct
    const vector = new THREE.Vector3(ndcX, ndcY, 0.5);
    vector.unproject(camera);

    const dir = vector.sub(camera.position).normalize();
    const distance = -camera.position.z / dir.z; // Project to Z=0 plane
    const pos = camera.position.clone().add(dir.multiplyScalar(distance));

    // 6. Apply Depth (Z)
    // MediaPipe Z is relative to the wrist, roughly -0.1 to 0.1 scale
    // Scale this up to match Three.js world units
    pos.z += -landmark.z * zDepthScale;

    return pos;
}

/**
 * Calculate palm normal vector from hand landmarks
 * @param {Array} landmarks - Array of MediaPipe landmarks
 * @param {Function} toWorldFn - Coordinate conversion function
 * @returns {THREE.Vector3} Normalized palm normal vector
 */
export function calculatePalmNormal(landmarks, toWorldFn) {
    const wristPos = toWorldFn(landmarks[0]);
    const indexPos = toWorldFn(landmarks[5]);
    const pinkyPos = toWorldFn(landmarks[17]);

    const v1 = new THREE.Vector3().subVectors(indexPos, wristPos);
    const v2 = new THREE.Vector3().subVectors(pinkyPos, wristPos);

    return new THREE.Vector3().crossVectors(v1, v2).normalize();
}

/**
 * Calculate bone direction vector from two landmarks
 * @param {Object} startLandmark - Start landmark position
 * @param {Object} endLandmark - End landmark position
 * @returns {THREE.Vector3} Normalized bone direction
 */
export function calculateBoneDirection(startPos, endPos) {
    return new THREE.Vector3().subVectors(endPos, startPos).normalize();
}

/**
 * Create rotation matrix from basis vectors
 * @param {THREE.Vector3} xAxis - X-axis direction
 * @param {THREE.Vector3} yAxis - Y-axis direction
 * @param {THREE.Vector3} zAxis - Z-axis direction
 * @returns {THREE.Matrix4} Rotation matrix
 */
export function createRotationMatrix(xAxis, yAxis, zAxis) {
    return new THREE.Matrix4().makeBasis(xAxis, yAxis, zAxis);
}

/**
 * Calculate orthogonal basis from a primary direction
 * @param {THREE.Vector3} primaryDir - Primary direction (will be Y-axis)
 * @param {THREE.Vector3} referenceUp - Reference up vector (default: world up)
 * @returns {Object} {xAxis, yAxis, zAxis}
 */
export function calculateOrthogonalBasis(primaryDir, referenceUp = new THREE.Vector3(0, 1, 0)) {
    const yAxis = primaryDir.clone().normalize();

    // X-axis perpendicular to Y and reference up
    let xAxis = new THREE.Vector3().crossVectors(referenceUp, yAxis);

    // If yAxis is parallel to referenceUp, use different reference
    if (xAxis.lengthSq() < 0.001) {
        xAxis = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 0, 1), yAxis);
    }
    xAxis.normalize();

    // Z-axis perpendicular to X and Y
    const zAxis = new THREE.Vector3().crossVectors(xAxis, yAxis).normalize();

    // Reconstruct X to ensure perfect orthogonality
    xAxis.crossVectors(yAxis, zAxis).normalize();

    return { xAxis, yAxis, zAxis };
}

/**
 * Smooth interpolation between two vectors
 * @param {THREE.Vector3} current - Current vector
 * @param {THREE.Vector3} target - Target vector
 * @param {number} alpha - Interpolation factor (0-1)
 * @returns {THREE.Vector3} Interpolated vector
 */
export function lerpVector3(current, target, alpha) {
    return current.clone().lerp(target, alpha);
}

/**
 * Smooth interpolation between two quaternions
 * @param {THREE.Quaternion} current - Current quaternion
 * @param {THREE.Quaternion} target - Target quaternion
 * @param {number} alpha - Interpolation factor (0-1)
 * @returns {THREE.Quaternion} Interpolated quaternion
 */
export function slerpQuaternion(current, target, alpha) {
    return current.clone().slerp(target, alpha);
}
