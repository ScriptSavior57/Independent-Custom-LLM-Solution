import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Check } from 'lucide-react';
import api from '../services/api';
import toast from 'react-hot-toast';
import { Card, CardContent } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Badge } from '../components/ui/badge';

export default function SubscriptionPage() {
  const { t } = useTranslation();
  const [plans, setPlans] = useState(null);
  const [currentSubscription, setCurrentSubscription] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchPlans();
    fetchCurrentSubscription();
  }, []);

  const fetchPlans = async () => {
    try {
      const response = await api.get('/subscription/plans');
      setPlans(response.data.plans);
    } catch (error) {
      toast.error(t('subscription.errors.loadPlans'));
    }
  };

  const fetchCurrentSubscription = async () => {
    try {
      const response = await api.get('/subscription/current');
      setCurrentSubscription(response.data.subscription);
    } catch (error) {
      console.error('Error fetching subscription:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSubscribe = async (plan) => {
    try {
      // In a real implementation, you would:
      // 1. Create payment method with Stripe Elements
      // 2. Call createSubscription with paymentMethodId
      // 3. Handle payment confirmation
      
      toast.info(t('subscription.stripePending'));
    } catch (error) {
      toast.error(t('subscription.errors.create'));
    }
  };

  if (loading || !plans) {
    return <div className="text-center py-12 text-muted-foreground">{t('common.loading')}</div>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-foreground">{t('subscription.title')}</h1>
        <p className="text-muted-foreground mt-2">{t('subscription.subtitle')}</p>
      </div>

      {currentSubscription && (
        <Card className="bg-primary/5 border-primary/20">
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-semibold text-lg text-foreground">{t('subscription.currentTitle')}</h3>
                <p className="text-muted-foreground">
                  {t('subscription.currentPlan', { plan: currentSubscription.plan, amount: currentSubscription.amount })}
                </p>
              </div>
              <Badge variant={currentSubscription.status === 'active' ? 'success' : 'warning'}>
                {currentSubscription.status === 'active' ? t('subscription.status.active') : t('subscription.status.pending')}
              </Badge>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid md:grid-cols-3 gap-6">
        {Object.entries(plans).map(([key, plan]) => {
          const isCurrentPlan = currentSubscription?.plan === key;
          return (
            <Card key={key} className={`flex flex-col ${isCurrentPlan ? 'ring-2 ring-primary' : ''}`}>
              <CardContent className="pt-6 flex flex-col flex-1">
                <div className="text-center mb-6">
                  <h3 className="text-2xl font-bold mb-2 text-foreground">{plan.name}</h3>
                  <div className="mb-4">
                    <span className="text-4xl font-bold text-foreground">${plan.price}</span>
                    <span className="text-muted-foreground">/mes</span>
                  </div>
                  <p className="text-muted-foreground">
                    {plan.messages === 'unlimited' 
                      ? t('subscription.messages.unlimited') 
                      : t('subscription.messages.limited', { count: plan.messages })}
                  </p>
                </div>

                <ul className="space-y-3 mb-6 flex-grow">
                  <li className="flex items-center">
                    <Check className="w-5 h-5 text-success mr-2" />
                    <span className="text-foreground">{t('subscription.features.chatgpt')}</span>
                  </li>
                  <li className="flex items-center">
                    <Check className="w-5 h-5 text-success mr-2" />
                    <span className="text-foreground">{t('subscription.features.gemini')}</span>
                  </li>
                  <li className="flex items-center">
                    <Check className="w-5 h-5 text-success mr-2" />
                    <span className="text-foreground">{t('subscription.features.history')}</span>
                  </li>
                  {key === 'premium' && (
                    <li className="flex items-center">
                      <Check className="w-5 h-5 text-success mr-2" />
                      <span className="text-foreground">{t('subscription.features.priority')}</span>
                    </li>
                  )}
                  {key === 'business' && (
                    <>
                      <li className="flex items-center">
                        <Check className="w-5 h-5 text-success mr-2" />
                        <span className="text-foreground">{t('subscription.features.support24')}</span>
                      </li>
                      <li className="flex items-center">
                        <Check className="w-5 h-5 text-success mr-2" />
                        <span className="text-foreground">{t('subscription.features.api')}</span>
                      </li>
                    </>
                  )}
                </ul>

                <Button
                  onClick={() => handleSubscribe(key)}
                  disabled={isCurrentPlan}
                  className="w-full"
                  variant={isCurrentPlan ? 'secondary' : 'default'}
                >
                  {isCurrentPlan ? t('subscription.button.current') : t('subscription.button.subscribe')}
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
