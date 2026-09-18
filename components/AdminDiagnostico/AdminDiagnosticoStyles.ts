import styled from "styled-components";

export const Container = styled.div`
  width: 100%;
  max-width: 1100px;
  margin: 0 auto;
  padding: 24px 16px;
`;

export const Wrapper = styled.div`
  display: flex;
  flex-direction: column;
  gap: 24px;
`;

export const Title = styled.h1`
  font-size: 28px;
  color: #1a1a1a;
  font-family: 'Poppins', sans-serif;
`;

export const Subtitle = styled.p`
  font-size: 14px;
  color: #666;
  line-height: 1.5;

  code {
    background: #f3f4f6;
    padding: 1px 5px;
    border-radius: 4px;
    font-size: 12px;
  }
`;

export const Card = styled.div`
  background: #fff;
  border: 1px solid #e5e5e5;
  border-radius: 12px;
  padding: 20px;
`;

export const CardTitle = styled.h2`
  font-size: 18px;
  margin-bottom: 12px;
  color: #1a1a1a;
  font-family: 'Poppins', sans-serif;

  code {
    background: #f3f4f6;
    padding: 1px 5px;
    border-radius: 4px;
    font-size: 14px;
  }
`;

export const Grid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 16px;
`;

export const StatBox = styled.div<{ $tone?: "default" | "warn" | "danger" | "ok" }>`
  padding: 16px;
  border-radius: 10px;
  background: ${(p) => {
    if (p.$tone === "warn") return "#FEF3C7";
    if (p.$tone === "danger") return "#FEE2E2";
    if (p.$tone === "ok") return "#D1FAE5";
    return "#F3F4F6";
  }};
`;

export const StatLabel = styled.p`
  font-size: 12px;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: #555;
  font-weight: 600;
`;

export const StatValue = styled.p`
  font-size: 24px;
  font-weight: 600;
  color: #1a1a1a;
  margin-top: 4px;
`;

export const StatHint = styled.p`
  font-size: 12px;
  color: #666;
  margin-top: 4px;
`;

export const Button = styled.button`
  background: #EB5757;
  color: #fff;
  border: none;
  border-radius: 8px;
  padding: 10px 16px;
  font-weight: 600;
  cursor: pointer;
  font-family: inherit;
  font-size: 14px;
  transition: background 0.2s;

  &:hover:not(:disabled) {
    background: #d94444;
  }

  &:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
`;

export const Row = styled.div`
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
  align-items: center;
`;

export const List = styled.ul`
  margin: 0;
  padding-left: 18px;
  display: flex;
  flex-direction: column;
  gap: 8px;
`;

export const ListItem = styled.li<{ $tone?: "default" | "warn" | "danger" | "ok" }>`
  font-size: 14px;
  line-height: 1.5;
  color: ${(p) => {
    if (p.$tone === "warn") return "#92400E";
    if (p.$tone === "danger") return "#991B1B";
    if (p.$tone === "ok") return "#065F46";
    return "#333";
  }};

  code {
    background: rgba(0, 0, 0, 0.06);
    padding: 1px 5px;
    border-radius: 4px;
    font-size: 13px;
  }
`;

export const Badge = styled.span<{ $tone?: "default" | "warn" | "danger" | "ok" }>`
  display: inline-block;
  font-size: 11px;
  font-weight: 700;
  padding: 3px 8px;
  border-radius: 999px;
  background: ${(p) => {
    if (p.$tone === "warn") return "#FDE68A";
    if (p.$tone === "danger") return "#FECACA";
    if (p.$tone === "ok") return "#A7F3D0";
    return "#E5E7EB";
  }};
  color: #111;
`;