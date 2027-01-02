import * as React from "react";
import Svg, { Path } from "react-native-svg";
import type { SvgProps } from "react-native-svg";
import { memo } from "react";
const SvgWise = (props: SvgProps) => <Svg fill="#9FE870" viewBox="0 0 24 24" {...props}><Path d="M6.49 7.47 0 15.05h11.59l1.3-3.58H7.92l3.03-3.5.02-.1-1.98-3.39h8.88l-6.88 18.93h4.7L24 .6H2.54z" /></Svg>;
const Memo = memo(SvgWise);
export default Memo;