import * as React from "react";
import Svg, { Path } from "react-native-svg";
import type { SvgProps } from "react-native-svg";
import { memo } from "react";
const SvgRevolut = (props: SvgProps) => <Svg fill="#191C1F" viewBox="0 0 24 24" {...props}><Path d="M20.91 6.96A6.97 6.97 0 0 0 13.95 0H2.42v3.86H13.4a3.17 3.17 0 0 1 3.21 3.04 3 3 0 0 1-.89 2.24 3 3 0 0 1-2.21.93H9.23a.3.3 0 0 0-.27.27v3.43q0 .1.05.16L16.27 24h5.3L14.3 13.9a7 7 0 0 0 6.61-6.94M6.9 5.92H2.42V24H6.9z" /></Svg>;
const Memo = memo(SvgRevolut);
export default Memo;