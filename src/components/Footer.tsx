import { Link } from "react-router";

export default function Footer() {
  return (
    <footer className="bg-burgundy-950 text-ivory/80">
      <div className="mx-auto max-w-7xl px-5 md:px-8 pt-20 pb-10">
        <p className="display text-[18vw] md:text-[12rem] leading-none text-ivory/10 select-none">UNITEN</p>
        <div className="mt-10 grid gap-10 md:grid-cols-4 text-sm">
          <div className="md:col-span-2 max-w-sm">
            <p className="text-ivory font-semibold">UNITEN Hoodie</p>
            <p className="mt-2">Heavyweight campus fleece. Made in small batches. Free delivery through our agents.</p>
          </div>
          <div className="flex flex-col gap-2">
            <p className="text-ivory font-semibold mb-1">Shop</p>
            <Link to="/product/uniten-varsity-hoodie" className="hover:text-ivory">Varsity Hoodie</Link>
            <Link to="/shop" className="hover:text-ivory">All products</Link>
          </div>
          <div className="flex flex-col gap-2">
            <p className="text-ivory font-semibold mb-1">Earn</p>
            <Link to="/affiliate" className="hover:text-ivory">Affiliate program</Link>
            <Link to="/account" className="hover:text-ivory">My account</Link>
          </div>
        </div>
        <div className="mt-16 pt-6 border-t border-ivory/10 flex flex-col md:flex-row gap-2 justify-between text-xs text-ivory/50">
          <p>© {new Date().getFullYear()} UNITEN Hoodie. All prices in RM.</p>
          <p>Secure payment by FPX and card.</p>
        </div>
      </div>
    </footer>
  );
}
