import * as React from "react";
import Svg, { Path } from "react-native-svg";
import type { SvgProps } from "react-native-svg";
import { memo } from "react";
const SvgSc = (props: SvgProps) => <Svg fill="none" viewBox="0 0 24 24" {...props}><Path fill="#38D200" d="M16.18 23.65 6.1 17.1s-1.26-.73-1.55-2.08c-.4-1.9.94-3.53.94-3.53L18.56 20a2.17 2.17 0 1 1-2.38 3.65" /><Path fill="#0473EA" d="M6.65 10.09S5.1 9.16 5.1 7a3.6 3.6 0 0 1 1.55-3.06l5.5-3.6a2.18 2.18 0 0 1 2.37 3.65L9.88 7l7.9 5.15s1.43.81 1.7 2.19c.4 1.92-.92 3.5-.92 3.5zm-.03 13.9c.51 0 .88-.16 1.24-.4l2.69-1.74-2.69-1.75a2.2 2.2 0 0 0-1.24-.4 2.15 2.15 0 0 0-1.54 3.68 2.2 2.2 0 0 0 1.54.62" /><Path fill="#38D200" d="M17 4.86c-.52 0-.88.17-1.24.4l-2.69 1.75 2.69 1.75c.36.23.74.4 1.24.4a2.15 2.15 0 0 0 0-4.3" /></Svg>;
const Memo = memo(SvgSc);
export default Memo;