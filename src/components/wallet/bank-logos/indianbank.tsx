import * as React from "react";
import Svg, { Path } from "react-native-svg";
import type { SvgProps } from "react-native-svg";
import { memo } from "react";
const SvgIndianbank = (props: SvgProps) => <Svg fill="none" viewBox="0 0 24 24" {...props}><Path fill="#fff" fillRule="evenodd" d="m13 13.04.04.04c5.86-8.5 16.23-.5 7.77 7.33l1.59 1.49-.55.55-7.32-.6-.17-3.94c-1.4 4.35-9.7 6.17-11.74-2.54l-2.18.44 3.38-5.73.48-.55 3.72 2.2C3.5 8.28 6.9-.26 16.5 3.18L16.77 2l.49-.49 3.78 6.39-.55.58-7.05 2.65.82-2.23c-3-1.1-4.33 2.3-1.26 4.24zm-3.78-.59 2.03 1.22-.6.55-1.81-.07c.17 2.69 4.3 2.77 4.16-1a8.4 8.4 0 0 1-3.78-.7m3.84.65q.9 1.06 1.26 2.1l.48-.52 1.64 1.6c2.22-2.07-.3-5.22-3.38-3.18" clipRule="evenodd" /><Path fill="#F4B035" fillRule="evenodd" d="M12.62 13.69c6.15 7.75-7.66 13.94-10.4 2.33L0 16.38l3.82-6.3 6.82 4.18-2.35.48c.61 2.92 4.2 2.5 4.33-1.05l-.07.04c-10.8.21-8.52-14.27 3.55-9.97l.61-1.66 3.72 6.39L13 11.72l.88-2.23c-3.07-1.11-4.39 2.27-1.33 4.24 5.46-8.92 16.4-.52 7.88 7.33l1.32 1.39-7.6.04.17-7.22L16 16.92c2.29-2.12-.3-5.27-3.38-3.23" clipRule="evenodd" /></Svg>;
const Memo = memo(SvgIndianbank);
export default Memo;