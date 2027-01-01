import * as React from "react";
import Svg, { G, Path, Defs, ClipPath } from "react-native-svg";
import type { SvgProps } from "react-native-svg";
import { memo } from "react";
const SvgAu = (props: SvgProps) => <Svg fill="none" viewBox="0 0 24 24" {...props}><G fill="#F47920" fillRule="evenodd" clipPath="url(#au_svg__clip0_45_4150)" clipRule="evenodd"><Path d="M5.9 12.48h2.52L7.16 9.47z" /><Path d="M20.34 12.32c0 2.76-1.55 4.11-4 4.11s-3.94-1.37-3.94-4.05V8.1a1 1 0 0 1 1-1 1 1 0 0 1 1 1v4.23c0 1.49.75 2.25 1.97 2.25s1.97-.74 1.97-2.18V8.1a1 1 0 0 1 1-1 1 1 0 0 1 1 1zm-9.6 4.05c-.47 0-.78-.28-.97-.7l-.6-1.43H5.15l-.64 1.5a1 1 0 0 1-.93.62.9.9 0 0 1-.92-.93q0-.22.12-.43l3.17-7.17c.22-.5.62-.8 1.17-.8h.12c.55 0 .94.3 1.16.8L11.58 15a1 1 0 0 1 .1.4.95.95 0 0 1-.94.96zM12 0a12 12 0 1 0 0 24 12 12 0 0 0 0-24" /></G><Defs><ClipPath id="au_svg__clip0_45_4150"><Path fill="#fff" d="M0 0h24v24H0z" /></ClipPath></Defs></Svg>;
const Memo = memo(SvgAu);
export default Memo;