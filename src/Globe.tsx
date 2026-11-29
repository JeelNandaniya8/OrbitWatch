import { lazy, Suspense, useEffect, useState } from 'react';
import CanvasGlobe from './CanvasGlobe';
import { REPLAY_MODEL, type OrbitModel } from './mission';

const WebGLGlobe = lazy(() => import('./WebGLGlobe'));

export default function Globe({ time, model=REPLAY_MODEL }: { time: number; model?:OrbitModel }) {
  const [hardware3D, setHardware3D] = useState(false);
  useEffect(() => {
    const probe = document.createElement('canvas');
    try {
      const context = probe.getContext('webgl2', { failIfMajorPerformanceCaveat: true });
      if (context) {
        context.getExtension('WEBGL_lose_context')?.loseContext();
        setHardware3D(true);
      }
    } catch {
      // The locally rendered globe supports the mission without a graphics context.
    }
  }, []);

  const softwareView = <div className="globe-wrapper" data-renderer="software"><CanvasGlobe time={time} model={model} /></div>;
  return <Suspense fallback={softwareView}>
    {hardware3D ? <WebGLGlobe time={time} model={model} /> : softwareView}
  </Suspense>;
}
