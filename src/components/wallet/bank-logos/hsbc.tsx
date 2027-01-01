import * as React from "react";
import Svg, { G, Path, Defs, ClipPath } from "react-native-svg";
import type { SvgProps } from "react-native-svg";
import { memo } from "react";
const SvgHsbc = (props: SvgProps) => <Svg fill="none" viewBox="0 0 24 24" {...props}><G clipPath="url(#hsbc_svg__clip0_45_4199)"><Path fill="#fff" d="M18 6H6.01v11.99h12z" /><Path fill="#DB0011" d="m24 12-6-6v12z" /><Path fill="#DB0011" d="m12 12 6-6H6.01zM0 12l6.01 6V6zm12 0-5.99 6h12z" /></G><Defs><ClipPath id="hsbc_svg__clip0_45_4199"><Path fill="#fff" d="M0 0h24v24H0z" /></ClipPath></Defs></Svg>;
const Memo = memo(SvgHsbc);
export default Memo;