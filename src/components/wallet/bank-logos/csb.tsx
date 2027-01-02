import * as React from "react";
import Svg, { Path } from "react-native-svg";
import type { SvgProps } from "react-native-svg";
import { memo } from "react";
const SvgCsb = (props: SvgProps) => <Svg fill="none" viewBox="0 0 24 24" {...props}><Path fill="#03428E" d="M0 0h24v24H0z" /><Path fill="#F37024" d="M11.62 10.45a5.4 5.4 0 0 0-4.43 2.35 4.01 4.01 0 1 1 0 6 5.35 5.35 0 1 0 4.43-8.35" /><Path fill="#F37024" d="M12.21 5.2a5.4 5.4 0 0 0-.53 5 4.02 4.02 0 1 1 4.97 3.35A5.35 5.35 0 1 0 12.2 5.2M8.65 17.6a5.3 5.3 0 0 0 3.73-3.37 4.01 4.01 0 1 1-1.46-5.82 5.35 5.35 0 1 0-2.27 9.18" /></Svg>;
const Memo = memo(SvgCsb);
export default Memo;