import * as React from "react";
import Svg, { Path } from "react-native-svg";
import type { SvgProps } from "react-native-svg";
import { memo } from "react";
const SvgFi = (props: SvgProps) => <Svg fill="#00B899" viewBox="0 0 24 24" {...props}><Path d="M14.9 4.62a3.2 3.2 0 0 1 3.3-3.16c1.8 0 3.28 1.42 3.28 3.16s-1.47 3.16-3.29 3.16a3.2 3.2 0 0 1-3.28-3.16M24 17.08h-.73C21.76 17.08 21 16 21 14.32v-3.16h-5.57v4.48c0 4.87 3.23 6.92 6.35 6.92H24Zm-18.42 1.5c0-1.63.9-2.37 2.73-2.37h4.54v-5.06H5.58v-2.1C5.58 7.4 7 6.5 8.7 6.5h4.13V1.45H7.3C2.93 1.44 0 3.75 0 8.6v13.95h5.58Z" /></Svg>;
const Memo = memo(SvgFi);
export default Memo;