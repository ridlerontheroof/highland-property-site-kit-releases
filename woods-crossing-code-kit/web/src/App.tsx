import { type ComponentType } from "react";
import { Route, Switch } from "wouter";
import { Layout } from "./components/Layout";
import { NotFound } from "./components/NotFound";
import { SeoUpdater } from "./components/SeoUpdater";
import { siteFacts } from "./data/generated";
import type { PageKey } from "./data/siteTypes";
import { Accessibility, Privacy, Terms } from "./pages/Legal";
import Amenities from "./pages/Amenities";
import { BlogArticle, KnowledgeArticle, NeighborhoodGuide } from "./pages/ArticlePage";
import { Blog, Knowledge, NeighborhoodGuides } from "./pages/ArticleHub";
import Apartment from "./pages/Apartment";
import AvailableUnits from "./pages/AvailableUnits";
import Contact from "./pages/Contact";
import Faqs from "./pages/Faqs";
import Fees from "./pages/Fees";
import FloorPlanDetail from "./pages/FloorPlanDetail";
import FloorPlans from "./pages/FloorPlans";
import Gallery from "./pages/Gallery";
import Home from "./pages/Home";
import Neighborhood from "./pages/Neighborhood";
import PetPolicy from "./pages/PetPolicy";
import Residents from "./pages/Residents";
import Reviews from "./pages/Reviews";
import ScheduleTour from "./pages/ScheduleTour";
import Sitemap from "./pages/Sitemap";

const PAGES: Record<PageKey, ComponentType> = {
  home: Home, availableUnits: AvailableUnits, floorPlans: FloorPlans, amenities: Amenities, neighborhood: Neighborhood, gallery: Gallery,
  fees: Fees, petPolicy: PetPolicy, faqs: Faqs, reviews: Reviews, contact: Contact, scheduleTour: ScheduleTour, residents: Residents,
  knowledge: Knowledge, blog: Blog, neighborhoodGuides: NeighborhoodGuides, privacy: Privacy, terms: Terms, accessibility: Accessibility, sitemap: Sitemap,
};
const DETAILS: Partial<Record<PageKey, ComponentType>> = { floorPlans: FloorPlanDetail, knowledge: KnowledgeArticle, blog: BlogArticle, neighborhoodGuides: NeighborhoodGuide };

const published = Object.entries(siteFacts.paths) as Array<[PageKey, string]>;

export function App() {
  return (
    <Layout>
      <SeoUpdater />
      <Switch>
        {published.map(([key, path]) => <Route key={key} path={path} component={PAGES[key]} />)}
        <Route path={`${siteFacts.paths.availableUnits}/:unit`} component={Apartment} />
        {published.map(([key, path]) => DETAILS[key] && <Route key={`${key}-detail`} path={`${path}/:slug`} component={DETAILS[key]} />)}
        <Route component={NotFound} />
      </Switch>
    </Layout>
  );
}
