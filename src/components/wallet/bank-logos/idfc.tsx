import * as React from "react";
import Svg, { G, Path, Defs, ClipPath } from "react-native-svg";
import type { SvgProps } from "react-native-svg";
import { memo } from "react";
const SvgIdfc = (props: SvgProps) => <Svg fill="none" viewBox="0 0 24 24" {...props}><G clipPath="url(#idfc_svg__clip0_45_4174)"><Path fill="#9C1D26" d="M24 0H0v24h24z" /><Path fill="#fff" d="M4.55 4.53h14.9v14.94H4.55zM20.7 3.27H3.29v17.45H20.7z" /><Path fill="#fff" d="M6.2 9.09h11.6V6.18H6.2zm0 8.72h2.9v-2.9H6.2zm0-4.36h7.24v-2.92H6.19z" /></G><Defs><ClipPath id="idfc_svg__clip0_45_4174"><Path fill="#fff" d="M0 0h24v24H0z" /></ClipPath></Defs></Svg>;
const Memo = memo(SvgIdfc);
export default Memo;