import {Composition} from 'remotion';
import {QuartoPT} from './QuartoPT';
import {GpuInfo} from './GpuInfo';
import {DUR_QUARTO, FPS as FPS_Q, Quarto60} from './Quarto60';
import {Casa90, DUR_CASA, FPS as FPS_C} from './Casa90';

export const Root = () => (
  <>
    <Composition id="QuartoPT" component={QuartoPT} durationInFrames={300} fps={30} width={1080} height={1920} />
    <Composition id="Quarto60" component={Quarto60} durationInFrames={DUR_QUARTO} fps={FPS_Q} width={1080} height={1920} />
    <Composition id="Casa90" component={Casa90} durationInFrames={DUR_CASA} fps={FPS_C} width={1080} height={1920} />
    <Composition id="GpuInfo" component={GpuInfo} durationInFrames={1} fps={30} width={1080} height={200} />
  </>
);
