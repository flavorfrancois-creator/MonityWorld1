import { useSearchParams } from 'react-router-dom';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../../components/ui/tabs';
import AdminVirtualCards from './AdminVirtualCards';
import AdminNFCCardLimits from './AdminNFCCardLimits';
import AdminNFCSubscriptions from './AdminNFCSubscriptions';

// Cartes virtuelles et NFC : un seul produit, regroupé sur une seule page.
export default function AdminCards() {
  const [params, setParams] = useSearchParams();
  const tab = ['cards', 'limits', 'subscriptions'].includes(params.get('tab')) ? params.get('tab') : 'cards';

  return (
    <Tabs value={tab} onValueChange={(v) => setParams({ tab: v })} className="p-4">
      <TabsList>
        <TabsTrigger value="cards" data-testid="cards-tab">Cartes</TabsTrigger>
        <TabsTrigger value="limits" data-testid="limits-tab">Limites par pays</TabsTrigger>
        <TabsTrigger value="subscriptions" data-testid="subscriptions-tab">Abonnements</TabsTrigger>
      </TabsList>
      <TabsContent value="cards"><AdminVirtualCards /></TabsContent>
      <TabsContent value="limits"><AdminNFCCardLimits /></TabsContent>
      <TabsContent value="subscriptions"><AdminNFCSubscriptions /></TabsContent>
    </Tabs>
  );
}
