import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { MessageSquare, CreditCard, TrendingUp, AlertCircle, Sparkles, ArrowRight, Zap } from 'lucide-react';
import api from '../services/api';
import toast from 'react-hot-toast';
import { Card, CardContent } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Badge } from '../components/ui/badge';

export default function Dashboard() {
  const { t, i18n } = useTranslation();
  const [subscription, setSubscription] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchSubscription();
  }, []);

  const fetchSubscription = async () => {
    try {
      const response = await api.get('/subscription/current');
      setSubscription(response.data.subscription);
    } catch (error) {
      console.error('Error fetching subscription:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-primary/30 border-t-primary rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-muted-foreground">{t('common.loading')}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Welcome Section */}
      <Card className="bg-primary text-primary-foreground border-0">
        <CardContent className="pt-6">
          <div className="flex items-start justify-between">
            <div>
              <h1 className="text-3xl lg:text-4xl font-bold mb-2">
                {t('dashboard.welcome')}
              </h1>
              <p className="text-primary-foreground/90 text-lg">
                {t('dashboard.subtitle')}
              </p>
            </div>
            <div className="hidden lg:block">
              <Sparkles className="w-24 h-24 text-primary-foreground/30" />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Subscription Status */}
      {subscription ? (
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h2 className="text-2xl font-bold text-foreground mb-1">{t('dashboard.subscription.title')}</h2>
                <p className="text-muted-foreground">{t('dashboard.subscription.subtitle')}</p>
              </div>
              <Badge variant={subscription.status === 'active' ? 'success' : 'warning'} className="text-sm px-4 py-2">
                {subscription.status === 'active' ? t('dashboard.subscription.active') : t('dashboard.subscription.pending')}
              </Badge>
            </div>
            
            <div className="grid md:grid-cols-3 gap-6 mb-6">
              <div className="p-4 bg-muted/50 rounded-xl">
                <p className="text-sm text-muted-foreground mb-1">{t('dashboard.subscription.plan')}</p>
                <p className="text-2xl font-bold text-foreground capitalize">{subscription.plan}</p>
              </div>
              <div className="p-4 bg-muted/50 rounded-xl">
                <p className="text-sm text-muted-foreground mb-1">{t('dashboard.subscription.price')}</p>
                <p className="text-2xl font-bold text-foreground">${subscription.amount}</p>
              </div>
              <div className="p-4 bg-muted/50 rounded-xl">
                <p className="text-sm text-muted-foreground mb-1">{t('dashboard.subscription.renewal')}</p>
                <p className="text-2xl font-bold text-foreground">
                  {new Date(subscription.endDate).toLocaleDateString(i18n.language === 'en' ? 'en-US' : 'es-MX', { 
                    day: 'numeric', 
                    month: 'short' 
                  })}
                </p>
              </div>
            </div>

            {subscription.usage && (
              <div className="mt-6">
                <div className="flex justify-between items-center mb-3">
                  <span className="text-sm font-semibold text-foreground">{t('dashboard.subscription.usage')}</span>
                  <span className="text-sm font-semibold text-foreground">
                    {subscription.usage.messagesUsed} / {subscription.usage.messageLimit === 'unlimited' ? '∞' : subscription.usage.messageLimit}
                  </span>
                </div>
                {subscription.usage.messageLimit !== 'unlimited' && (
                  <>
                    <div className="w-full bg-muted rounded-full h-3 overflow-hidden">
                      <div
                        className="bg-primary h-full rounded-full transition-all duration-500 ease-out"
                        style={{ width: `${Math.min(subscription.usage.percentageUsed, 100)}%` }}
                      />
                    </div>
                    {subscription.usage.percentageUsed >= 80 && (
                      <div className="mt-3 flex items-center gap-2 text-warning-foreground bg-warning/20 px-4 py-2 rounded-lg">
                        <AlertCircle size={18} />
                        <span className="text-sm font-medium">
                          {t('dashboard.subscription.limitWarning')} ({Math.round(subscription.usage.percentageUsed)}%)
                        </span>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}

            <div className="mt-6 pt-6 border-t border-border">
              <Button variant="secondary" asChild>
                <Link to="/subscription">{t('dashboard.subscription.manage')}</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card className="text-center py-12">
          <CardContent>
            <div className="w-20 h-20 bg-primary/10 rounded-2xl flex items-center justify-center mx-auto mb-6">
              <CreditCard className="w-10 h-10 text-primary" />
            </div>
            <h3 className="text-2xl font-bold text-foreground mb-2">
              {t('dashboard.subscription.noSubscription.title')}
            </h3>
            <p className="text-muted-foreground mb-8 max-w-md mx-auto">
              {t('dashboard.subscription.noSubscription.description')}
            </p>
            <Button asChild>
              <Link to="/subscription" className="inline-flex items-center gap-2">
                {t('dashboard.subscription.noSubscription.cta')}
                <ArrowRight className="w-5 h-5" />
              </Link>
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Quick Actions */}
      <div className="grid md:grid-cols-2 gap-6">
        <Card className="group hover:shadow-lg hover:-translate-y-0.5 transition-all">
          <Link to="/chat">
            <CardContent className="pt-6 flex items-center space-x-4">
              <div className="w-14 h-14 bg-primary rounded-2xl flex items-center justify-center group-hover:scale-110 transition-transform">
                <MessageSquare className="w-7 h-7 text-primary-foreground" />
              </div>
              <div className="flex-1">
                <h3 className="font-bold text-lg text-foreground mb-1">{t('dashboard.quickActions.chat.title')}</h3>
                <p className="text-muted-foreground text-sm">{t('dashboard.quickActions.chat.description')}</p>
              </div>
              <ArrowRight className="w-5 h-5 text-muted-foreground group-hover:text-primary group-hover:translate-x-1 transition-all" />
            </CardContent>
          </Link>
        </Card>

        <Card className="group hover:shadow-lg hover:-translate-y-0.5 transition-all">
          <Link to="/subscription">
            <CardContent className="pt-6 flex items-center space-x-4">
              <div className="w-14 h-14 bg-accent rounded-2xl flex items-center justify-center group-hover:scale-110 transition-transform">
                <TrendingUp className="w-7 h-7 text-accent-foreground" />
              </div>
              <div className="flex-1">
                <h3 className="font-bold text-lg text-foreground mb-1">{t('dashboard.quickActions.subscription.title')}</h3>
                <p className="text-muted-foreground text-sm">{t('dashboard.quickActions.subscription.description')}</p>
              </div>
              <ArrowRight className="w-5 h-5 text-muted-foreground group-hover:text-primary group-hover:translate-x-1 transition-all" />
            </CardContent>
          </Link>
        </Card>
      </div>

      {/* Stats Cards */}
      <div className="grid md:grid-cols-3 gap-6">
        <Card className="border-primary/20 bg-primary/5">
          <CardContent className="pt-6">
            <div className="flex items-center justify-between mb-4">
              <div className="w-12 h-12 bg-primary rounded-xl flex items-center justify-center">
                <Zap className="w-6 h-6 text-primary-foreground" />
              </div>
              <span className="text-3xl font-bold text-primary">
                {subscription?.usage?.messagesUsed || 0}
              </span>
            </div>
            <p className="text-sm font-semibold text-muted-foreground">{t('dashboard.stats.messages')}</p>
          </CardContent>
        </Card>

        <Card className="border-primary/20 bg-primary/5">
          <CardContent className="pt-6">
            <div className="flex items-center justify-between mb-4">
              <div className="w-12 h-12 bg-primary rounded-xl flex items-center justify-center">
                <MessageSquare className="w-6 h-6 text-primary-foreground" />
              </div>
              <span className="text-3xl font-bold text-primary">
                {subscription?.plan ? subscription.plan.charAt(0).toUpperCase() + subscription.plan.slice(1) : 'N/A'}
              </span>
            </div>
            <p className="text-sm font-semibold text-muted-foreground">{t('dashboard.stats.plan')}</p>
          </CardContent>
        </Card>

        <Card className="border-success/20 bg-success/5">
          <CardContent className="pt-6">
            <div className="flex items-center justify-between mb-4">
              <div className="w-12 h-12 bg-success rounded-xl flex items-center justify-center">
                <Sparkles className="w-6 h-6 text-success-foreground" />
              </div>
              <span className="text-3xl font-bold text-success">
                {subscription?.status === 'active' ? '✓' : '—'}
              </span>
            </div>
            <p className="text-sm font-semibold text-muted-foreground">{t('dashboard.stats.status')}</p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
