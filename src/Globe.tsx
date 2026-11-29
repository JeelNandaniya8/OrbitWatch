import { lazy, Suspense, useEffect, useState } from 'react';
import CanvasGlobe from './CanvasGlobe';

const WebGLGlobe = lazy(() => import('./WebGLGlobe'));

export default function Globe({ time }: { time: number }) {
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

  const softwareView = <div className="globe-wrapper" data-renderer="software"><CanvasGlobe time={time} /></div>;
  return <Suspense fallback={softwareView}>
    {hardware3D ? <WebGLGlobe time={time} /> : softwareView}
  </Suspense>;
}
