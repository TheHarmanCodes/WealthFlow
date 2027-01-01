import * as React from "react";
import Svg, { Path } from "react-native-svg";
import type { SvgProps } from "react-native-svg";
import { memo } from "react";
const SvgCitibank = (props: SvgProps) => <Svg fill="none" viewBox="0 0 24 24" {...props}><Path fill="#004685" d="m7.32 16.74-.05.04c-.69.7-1.5 1.08-2.32 1.08-1.72 0-2.97-1.3-2.97-3.08s1.25-3.07 2.97-3.07q1.26 0 2.32 1.08l.05.04 1.1-1.34-.02-.04A4.2 4.2 0 0 0 5 9.83a4.77 4.77 0 0 0-5 4.95c0 1.5.52 2.77 1.5 3.67.9.83 2.14 1.29 3.5 1.29 1.37 0 2.47-.53 3.4-1.62l.03-.04zm2.23 2.82h1.96V9.99H9.55zm9.63-2.08q-.78.47-1.44.47c-.64 0-.92-.33-.92-1.08V11.8h2V10h-2V7.02L14.9 8.05V10h-1.66v1.8h1.66v5.4c0 1.47.87 2.48 2.17 2.5.88.02 1.41-.24 1.74-.44l.02-.01.47-1.85zm1.63 2.07h1.96V10H20.8z" /><Path fill="#EE1C25" d="M23.91 8.31a9.6 9.6 0 0 0-7.79-4.05c-3.02 0-6 1.52-7.78 4.05l-.1.13h2.26l.03-.03C12.06 6.83 14.06 6 16.13 6s4.06.84 5.6 2.42l.02.03H24z" /></Svg>;
const Memo = memo(SvgCitibank);
export default Memo;