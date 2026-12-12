import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import Index from "./pages/Index";
import NotFound from "./pages/NotFound";
import Checkout from "./pages/Checkout";
import Orders from "./pages/Orders";
import Diy from "./pages/Diy";
import Brief from "./pages/Brief";
import Briefs from "./pages/Briefs";
import CardLanding from "./pages/CardLanding";
import CardMember from "./pages/CardMember";
import CardAdmin from "./pages/CardAdmin";
import Boost from "./pages/Boost";
import BoostAdmin from "./pages/BoostAdmin";
import BoostReport from "./pages/BoostReport";
import Earn from "./pages/Earn";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Index />} />
          <Route path="/checkout" element={<Checkout />} />
          <Route path="/orders" element={<Orders />} />
          <Route path="/brief" element={<Brief />} />
          <Route path="/briefs" element={<Briefs />} />
          <Route path="/diy" element={<Diy />} />
          <Route path="/card" element={<CardLanding />} />
          <Route path="/card/admin" element={<CardAdmin />} />
          <Route path="/card/:code" element={<CardMember />} />
          <Route path="/boost" element={<Boost />} />
          <Route path="/boost/admin" element={<BoostAdmin />} />
          <Route path="/boost/report/:id" element={<BoostReport />} />
          <Route path="/earn" element={<Earn />} />
          {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
