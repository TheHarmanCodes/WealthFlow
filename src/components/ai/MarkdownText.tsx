import React, { useMemo } from "react";
import { View, useColorScheme } from "react-native";
import { AppText as Text } from "@/components/ui/app-text";

export interface MarkdownTextProps {
  children: string;
  baseColor?: string;
}

type InlineToken =
  | { kind: "text"; value: string }
  | { kind: "bold"; value: string }
  | { kind: "code"; value: string };

type BlockToken =
  | { kind: "heading"; text: string }
  | { kind: "bullet"; text: string }
  | { kind: "numbered"; numberLabel: string; text: string }
  | { kind: "paragraph"; text: string };

/**
 * Strips raw markdown syntax for clean single-line drawer previews.
 */
export function stripMarkdownForPreview(raw?: string | null): string {
  if (!raw) return "";
  return raw
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/^[\t ]*[-*]\s+/gm, "")
    .replace(/^[\t ]*\d+\.\s+/gm, "")
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

function tokenizeInline(line: string): InlineToken[] {
  const tokens: InlineToken[] = [];
  const pattern = /(\*\*[^*]+?\*\*|`[^`]+?`)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(line)) !== null) {
    if (match.index > lastIndex) {
      tokens.push({ kind: "text", value: line.slice(lastIndex, match.index) });
    }
    const raw = match[0];
    if (raw.startsWith("**") && raw.endsWith("**") && raw.length > 4) {
      tokens.push({ kind: "bold", value: raw.slice(2, -2) });
    } else if (raw.startsWith("`") && raw.endsWith("`") && raw.length > 2) {
      tokens.push({ kind: "code", value: raw.slice(1, -1) });
    } else {
      tokens.push({ kind: "text", value: raw });
    }
    lastIndex = match.index + raw.length;
  }

  if (lastIndex < line.length) {
    tokens.push({ kind: "text", value: line.slice(lastIndex) });
  }

  return tokens;
}

function parseBlocks(markdown: string): BlockToken[] {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const blocks: BlockToken[] = [];
  let paragraphLines: string[] = [];

  const flushParagraph = () => {
    if (paragraphLines.length > 0) {
      blocks.push({ kind: "paragraph", text: paragraphLines.join("\n") });
      paragraphLines = [];
    }
  };

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();

    if (!trimmed) {
      flushParagraph();
      continue;
    }

    const headingMatch = trimmed.match(/^#{1,4}\s+(.+)$/);
    if (headingMatch) {
      flushParagraph();
      blocks.push({ kind: "heading", text: headingMatch[1].trim() });
      continue;
    }

    const bulletMatch = rawLine.match(/^[\t ]*[-*]\s+(.+)$/);
    if (bulletMatch) {
      flushParagraph();
      blocks.push({ kind: "bullet", text: bulletMatch[1].trim() });
      continue;
    }

    const numberedMatch = rawLine.match(/^[\t ]*(\d+)\.\s+(.+)$/);
    if (numberedMatch) {
      flushParagraph();
      blocks.push({
        kind: "numbered",
        numberLabel: `${numberedMatch[1]}.`,
        text: numberedMatch[2].trim(),
      });
      continue;
    }

    paragraphLines.push(trimmed);
  }

  flushParagraph();
  return blocks;
}

function InlineMarkdownText({
  text,
  textColor,
  isDark,
  boldHeading = false,
}: {
  text: string;
  textColor: string;
  isDark: boolean;
  boldHeading?: boolean;
}) {
  const tokens = useMemo(() => tokenizeInline(text), [text]);
  const codeBg = isDark ? "rgba(255,255,255,0.12)" : "rgba(0,122,255,0.09)";
  const codeColor = isDark ? "#E5E7EB" : "#0051B3";

  return (
    <Text
      selectable
      style={{ color: textColor }}
      className={
        boldHeading
          ? "text-[15px] leading-[21px] font-jakarta-bold"
          : "text-[15px] leading-[21px] font-jakarta-regular"
      }
    >
      {tokens.map((tok, idx) => {
        if (tok.kind === "bold") {
          return (
            <Text key={idx} className="font-jakarta-bold">
              {tok.value}
            </Text>
          );
        }
        if (tok.kind === "code") {
          return (
            <Text
              key={idx}
              style={{
                backgroundColor: codeBg,
                color: codeColor,
                fontVariant: ["tabular-nums"],
              }}
              className="font-jakarta-semibold text-[13.5px]"
            >
              {` ${tok.value} `}
            </Text>
          );
        }
        return <React.Fragment key={idx}>{tok.value}</React.Fragment>;
      })}
    </Text>
  );
}

export function MarkdownText({ children, baseColor }: MarkdownTextProps) {
  const isDark = useColorScheme() === "dark";
  const textColor = baseColor ?? (isDark ? "#FFFFFF" : "#111827");
  const blocks = useMemo(() => parseBlocks(children), [children]);

  return (
    <View>
      {blocks.map((block, idx) => {
        const prev = idx > 0 ? blocks[idx - 1] : null;
        const isFirst = idx === 0;

        if (block.kind === "heading") {
          return (
            <View
              key={idx}
              style={{ marginTop: isFirst ? 0 : 8, marginBottom: 4 }}
            >
              <InlineMarkdownText
                text={block.text}
                textColor={textColor}
                isDark={isDark}
                boldHeading
              />
            </View>
          );
        }

        if (block.kind === "bullet") {
          const prevWasList =
            prev?.kind === "bullet" || prev?.kind === "numbered";
          return (
            <View
              key={idx}
              style={{ marginTop: isFirst ? 0 : prevWasList ? 6 : 4 }}
              className="flex-row items-start pl-1 gap-2.5"
            >
              <View
                style={{ backgroundColor: "#007AFF", marginTop: 8 }}
                className="w-1.5 h-1.5 rounded-full"
              />
              <View className="flex-1">
                <InlineMarkdownText
                  text={block.text}
                  textColor={textColor}
                  isDark={isDark}
                />
              </View>
            </View>
          );
        }

        if (block.kind === "numbered") {
          const prevWasList =
            prev?.kind === "bullet" || prev?.kind === "numbered";
          return (
            <View
              key={idx}
              style={{ marginTop: isFirst ? 0 : prevWasList ? 6 : 4 }}
              className="flex-row items-start pl-1 gap-2"
            >
              <Text
                style={{ color: "#007AFF", fontVariant: ["tabular-nums"] }}
                className="text-[14px] leading-[21px] font-jakarta-bold min-w-[18px]"
              >
                {block.numberLabel}
              </Text>
              <View className="flex-1">
                <InlineMarkdownText
                  text={block.text}
                  textColor={textColor}
                  isDark={isDark}
                />
              </View>
            </View>
          );
        }

        return (
          <View key={idx} style={{ marginTop: isFirst ? 0 : 6 }}>
            <InlineMarkdownText
              text={block.text}
              textColor={textColor}
              isDark={isDark}
            />
          </View>
        );
      })}
    </View>
  );
}
