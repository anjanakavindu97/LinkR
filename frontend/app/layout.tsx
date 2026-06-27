import './globals.css';

export const metadata = {
  title: 'Linkr',
  description: 'Modern link shortener with analytics',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
