import * as React from "react";
import Svg, { G, Path } from "react-native-svg";
import type { SvgProps } from "react-native-svg";
import { memo } from "react";
const SvgFederal = (props: SvgProps) => <Svg viewBox="0 0 1548 1355" {...props}><G><G><G fill="#004cbe"><Path d="M284.6 969.96c-125.78 0-221.67 84.51-244.68 197.22L.14 1354.73h256.13c125.79 0 221.68-84.5 244.68-197.21l39.78-187.56zM489.26.8C363.48.8 267.59 85.31 244.58 198.02l-71.33 336.74-.97 4.59h3.84q3.22-8.12 6.97-15.93c39.55-81.74 122.19-137.84 224.67-137.84h855.64c125.78 0 221.67-84.5 244.68-197.22L1547.86.81z" /><Path d="M386.2 485.38c-125.79 0-221.68 84.5-244.69 197.22l-72.3 341.33h3.83c36.13-90.29 122.65-153.77 231.65-153.77h546.98c125.79 0 221.68-84.5 244.69-197.22l39.77-187.55z" /></G></G></G></Svg>;
const Memo = memo(SvgFederal);
export default Memo;