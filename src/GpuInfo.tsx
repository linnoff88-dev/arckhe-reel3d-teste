import {AbsoluteFill} from 'remotion';
import {useMemo} from 'react';

// mostra qual placa o WebGL do render headless está usando
export const GpuInfo = () => {
  const txt = useMemo(() => {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return 'sem webgl2';
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const r = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
    console.log('GPUINFO ' + r);
    return String(r);
  }, []);
  return <AbsoluteFill style={{background: '#fff', fontSize: 40, padding: 40}}>{txt}</AbsoluteFill>;
};
