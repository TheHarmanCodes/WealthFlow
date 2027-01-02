import * as React from "react";
import Svg, { Path } from "react-native-svg";
import type { SvgProps } from "react-native-svg";
import { memo } from "react";
const SvgCanara = (props: SvgProps) => <Svg fill="none" viewBox="0 0 24 24" {...props}><Path fill="#FFB600" d="m10.43 21.3 2.81-3.72-2.11-.29-1.19 1.44c-.26.3-.69.12-.91-.04l-6.1-4.34c-.22-.17-.03-.46.21-.5l6.1-1 .73-1.24-9.52 1.57c-.36.05-.63.46-.3.73l8.93 7.33c.31.26.99.53 1.35.05" /><Path fill="#019EEC" d="m16.37 2.89 7.33 13.35c.75 1.36 0 2.78-1.28 2.6l-8.5-1.16.84-1.44 6.14.8c.63.08.57-.36.3-.85L16.03 5.4c-.11-.2-.48-.3-.6-.09L9.7 15.07c-.17.3-.22.49.15.54l2.42.3-1.14 1.38-3.08-.42c-.57-.08-.82-.6-.48-1.17l7.37-12.56c.34-.57.97-1.1 1.43-.25" /><Path fill="#FFB500" d="m14.3 16.18.6-.79 2.62-3.46c.59-.77.46-1.64-.33-1.5l-4.62.75-.6 1.22 2.49-.4c.53-.1.64.51.22 1.01L13 15.04l-.73.88-2.01 2.42 1.65 1z" /></Svg>;
const Memo = memo(SvgCanara);
export default Memo;