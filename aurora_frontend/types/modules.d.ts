// Type declarations for modules without TypeScript support

declare module 'cytoscape-cola' {
  import { Ext } from 'cytoscape';
  const cola: Ext;
  export default cola;
}

declare module 'react-plotly.js' {
  import { Component } from 'react';
  import { PlotParams } from 'plotly.js';

  interface PlotProps extends Partial<PlotParams> {
    data: Partial<PlotParams['data']>;
    layout?: Partial<PlotParams['layout']>;
    config?: Partial<PlotParams['config']>;
    frames?: Partial<PlotParams['frames']>;
    style?: React.CSSProperties;
    className?: string;
    useResizeHandler?: boolean;
    onInitialized?: (figure: Readonly<PlotParams>, graphDiv: Readonly<HTMLElement>) => void;
    onUpdate?: (figure: Readonly<PlotParams>, graphDiv: Readonly<HTMLElement>) => void;
    onPurge?: (figure: Readonly<PlotParams>, graphDiv: Readonly<HTMLElement>) => void;
    onError?: (err: Readonly<Error>) => void;
    onClickAnnotation?: (event: Readonly<any>) => void;
    onLegendClick?: (event: Readonly<any>) => boolean;
    onLegendDoubleClick?: (event: Readonly<any>) => boolean;
    onSliderChange?: (event: Readonly<any>) => void;
    onSliderEnd?: (event: Readonly<any>) => void;
    onSliderStart?: (event: Readonly<any>) => void;
  }

  export default class Plot extends Component<PlotProps> {}
}
