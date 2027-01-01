import * as React from "react";
import Svg, { Path } from "react-native-svg";
import type { SvgProps } from "react-native-svg";
import { memo } from "react";
const SvgRbl = (props: SvgProps) => <Svg fill="none" viewBox="0 0 24 24" {...props}><Path fill="#21317D" d="M7.42 5.8V0H2.86v13.72A9.2 9.2 0 0 1 7.42 5.8m5.15-1.2v4.58a4.57 4.57 0 1 1-5.14 4.53v7.92a9.14 9.14 0 0 0 13.72-7.92 9.14 9.14 0 0 0-8.58-9.12" /><Path fill="#ED1C24" d="M7.42 5.8a9.2 9.2 0 0 0-4.56 7.92V24h4.56V13.71a4.6 4.6 0 0 1 4-4.53V4.59a9 9 0 0 0-4 1.21" /></Svg>;
const Memo = memo(SvgRbl);
export default Memo;