import React from 'react';
import { Canvas } from '@react-three/fiber';
import { Paper3D } from './Paper3D';
import { VirtualKeyboard3D } from './VirtualKeyboard3D';
import { TextEditor3D } from './TextEditor3D';
import { interactionManager } from '../../interaction/interactionManager';
import { useWorkspaceStore } from '../../interaction/useWorkspaceStore';

const SpatialAnchorMesh: React.FC = () => {
  const selected = useWorkspaceStore((s) => s.selectedObject);
  const obj = useWorkspaceStore((s) =>
    s.selectedObject ? s.objects[s.selectedObject] : null
  );

  if (!selected || !obj || !obj.visible) return null;

  return (
    <mesh
      position={[obj.position.x, obj.position.y, -0.5]}
      rotation={[obj.rotation.x, obj.rotation.y, obj.rotation.z]}
      scale={obj.scale}
    >
      <ringGeometry args={[0.9, 0.94, 48]} />
      <meshBasicMaterial color="#2563eb" transparent opacity={0.22} />
    </mesh>
  );
};

export const WorkspaceScene: React.FC = () => {
  return (
    <>
      {/* Transparent Three.js layer for 3D spatial depth */}
      <div className="workspace-canvas-wrap" aria-hidden="true">
        <Canvas
          camera={{ position: [0, 0.2, 5.2], fov: 48 }}
          gl={{ alpha: true, antialias: true, powerPreference: 'high-performance' }}
          dpr={[1, 1.5]}
          onPointerMissed={() => interactionManager.select_object(null, 'mouse')}
        >
          <ambientLight intensity={1.0} />
          <SpatialAnchorMesh />
        </Canvas>
      </div>

      {/* Interactive CSS-3D spatial object layer */}
      <div className="spatial-stage">
        <Paper3D />
        <VirtualKeyboard3D />
        <TextEditor3D />
      </div>
    </>
  );
};
