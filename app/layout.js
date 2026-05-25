import "./globals.css";

export const metadata = {
  title: "Channel Foundation Builder — License Manager",
  description: "Dashboard quản lý bản quyền phần mềm Channel Foundation Builder",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
