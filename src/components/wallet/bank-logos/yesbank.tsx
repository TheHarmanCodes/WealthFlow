import * as React from "react";
import Svg, { G, Path, Defs, ClipPath } from "react-native-svg";
import type { SvgProps } from "react-native-svg";
import { memo } from "react";
const SvgYesbank = (props: SvgProps) => <Svg fill="none" viewBox="0 0 24 24" {...props}><G fill="#CB2448" clipPath="url(#yesbank_svg__clip0_45_4194)"><Path d="M17.13 9.47c-3.7 3.63-6.88 6.7-7.07 6.85a5 5 0 0 1-1.57.76c-.65.18-1.22.18-2.97.03a34 34 0 0 0-1.68-.12c-.12.02 3.24 3.2 3.7 3.51a4 4 0 0 0 4.89-.53c.3-.3 11.6-16.94 11.57-17.02q-.03-.06-.09-.07c-.03 0-3.08 2.97-6.78 6.6" /><Path d="M2.97 13.05c-.42.1-2.77.85-2.92.94q-.19.14.37.32c.84.25 1.53.7 2.58 1.72l.47.45 1.93.17c2.16.18 2.46.19 2.71.08.37-.15.61-.67.5-1.07-.08-.33-.14-.39-.75-.88a9 9 0 0 0-2.69-1.62 4.4 4.4 0 0 0-2.2-.1" /></G><Defs><ClipPath id="yesbank_svg__clip0_45_4194"><Path fill="#fff" d="M0 0h24v24H0z" /></ClipPath></Defs></Svg>;
const Memo = memo(SvgYesbank);
export default Memo;