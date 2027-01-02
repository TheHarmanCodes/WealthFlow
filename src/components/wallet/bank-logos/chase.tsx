import * as React from "react";
import Svg, { G, Path, Defs, ClipPath } from "react-native-svg";
import type { SvgProps } from "react-native-svg";
import { memo } from "react";
const SvgChase = (props: SvgProps) => <Svg fill="none" viewBox="0 0 24 24" {...props}><G fill="#126BC5" clipPath="url(#chase_svg__clip0_51_1425)"><Path d="M8.57 0a.8.8 0 0 0-.8.8v5.96H23.5L16.34 0zM24 8.57a.8.8 0 0 0-.8-.8h-5.96V23.5L24 16.34zM15.43 24a.8.8 0 0 0 .8-.8v-5.96H.51L7.66 24zM0 15.43c0 .5.4.8.8.8h5.96V.62L0 7.76z" /></G><Defs><ClipPath id="chase_svg__clip0_51_1425"><Path fill="#fff" d="M0 0h24v24H0z" /></ClipPath></Defs></Svg>;
const Memo = memo(SvgChase);
export default Memo;