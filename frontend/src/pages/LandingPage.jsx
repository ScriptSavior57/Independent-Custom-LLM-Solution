import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { MessageSquare, Zap, Shield, Check, Sparkles, ArrowRight, Star } from 'lucide-react';
import LanguageSelector from '../components/LanguageSelector';
import ThemeToggle from '../components/ThemeToggle';
import { Button } from '../components/ui/button';
import { Card, CardContent } from '../components/ui/card';

export default function LandingPage() {
  const { t, i18n } = useTranslation();

  const features = [
    {
      icon: MessageSquare,
      title: t('landing.features.dualModels.title'),
      description: t('landing.features.dualModels.description'),
      color: 'from-blue-500 to-cyan-500'
    },
    {
      icon: Zap,
      title: t('landing.features.fixedPrice.title'),
      description: t('landing.features.fixedPrice.description'),
      color: 'from-purple-500 to-pink-500'
    },
    {
      icon: Shield,
      title: t('landing.features.secure.title'),
      description: t('landing.features.secure.description'),
      color: 'from-green-500 to-emerald-500'
    },
  ];

  const plans = [
    {
      name: t('landing.pricing.basic.name'),
      price: t('landing.pricing.basic.price'),
      messages: t('landing.pricing.basic.messages'),
      popular: false,
      features: [
        t('landing.pricing.basic.features.1'),
        t('landing.pricing.basic.features.2'),
        t('landing.pricing.basic.features.3'),
        t('landing.pricing.basic.features.4')
      ]
    },
    {
      name: t('landing.pricing.premium.name'),
      price: t('landing.pricing.premium.price'),
      messages: t('landing.pricing.premium.messages'),
      popular: true,
      features: [
        t('landing.pricing.premium.features.1'),
        t('landing.pricing.premium.features.2'),
        t('landing.pricing.premium.features.3'),
        t('landing.pricing.premium.features.4'),
        t('landing.pricing.premium.features.5')
      ]
    },
    {
      name: t('landing.pricing.business.name'),
      price: t('landing.pricing.business.price'),
      messages: t('landing.pricing.business.messages'),
      popular: false,
      features: [
        t('landing.pricing.business.features.1'),
        t('landing.pricing.business.features.2'),
        t('landing.pricing.business.features.3'),
        t('landing.pricing.business.features.4'),
        t('landing.pricing.business.features.5'),
        t('landing.pricing.business.features.6')
      ]
    },
  ];

  return (
    <div className="min-h-screen bg-background">
      {/* Navigation */}
      <nav className="border-b border-border bg-card/80 backdrop-blur-xl sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center space-x-2">
              <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center">
                <Sparkles className="w-5 h-5 text-primary-foreground" />
              </div>
              <span className="text-xl font-bold text-gradient">
                AI Chat Platform
              </span>
            </div>
            <div className="flex items-center space-x-4">
              <ThemeToggle />
              <LanguageSelector />
              <Button variant="ghost" asChild>
                <Link to="/register">{t('nav.login')}</Link>
              </Button>
              <Button asChild>
                <Link to="/register">{t('landing.cta')}</Link>
              </Button>
            </div>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 lg:py-32">
        <div className="text-center max-w-4xl mx-auto">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 text-primary text-sm font-medium mb-6">
            <Star className="w-4 h-4 fill-primary" />
            <span>{t('landing.trustBadge')}</span>
          </div>
          
          <h1 className="text-5xl lg:text-7xl font-bold mb-6 leading-tight">
            <span className="text-gradient">{t('landing.title')}</span>
            <br />
            {t('landing.titleSuffix')}
          </h1>
          
          <p className="text-xl lg:text-2xl text-muted-foreground mb-10 leading-relaxed">
            {t('landing.subtitle')}
          </p>
          
          <div className="flex flex-col sm:flex-row justify-center gap-4 mb-12">
            <Button asChild size="lg" className="text-lg px-8 py-4 group">
              <Link to="/register">
                {t('landing.cta')}
                <ArrowRight className="w-5 h-5 ml-2 group-hover:translate-x-1 transition-transform" />
              </Link>
            </Button>
            <Button variant="secondary" asChild size="lg" className="text-lg px-8 py-4">
              <Link to="#pricing">{t('landing.viewPlans')}</Link>
            </Button>
          </div>

          {/* Trust Indicators */}
          <div className="flex flex-wrap justify-center items-center gap-8 text-sm text-muted-foreground">
            <div className="flex items-center gap-2">
              <Check className="w-5 h-5 text-success" />
              <span>{t('landing.trust1')}</span>
            </div>
            <div className="flex items-center gap-2">
              <Check className="w-5 h-5 text-success" />
              <span>{t('landing.trust2')}</span>
            </div>
            <div className="flex items-center gap-2">
              <Check className="w-5 h-5 text-success" />
              <span>{t('landing.trust3')}</span>
            </div>
          </div>
        </div>

        {/* Features Grid */}
        <div className="mt-32 grid md:grid-cols-3 gap-8">
          {features.map((feature, idx) => {
            const Icon = feature.icon;
            return (
              <Card key={idx} className="group hover:shadow-lg hover:-translate-y-0.5 transition-all">
                <CardContent className="pt-6">
                  <div className={`w-14 h-14 rounded-2xl bg-gradient-to-br ${feature.color} flex items-center justify-center mb-4 group-hover:scale-110 transition-transform duration-200`}>
                    <Icon className="w-7 h-7 text-white" />
                  </div>
                  <h3 className="text-xl font-semibold mb-2 text-card-foreground">{feature.title}</h3>
                  <p className="text-muted-foreground leading-relaxed">{feature.description}</p>
                </CardContent>
              </Card>
            );
          })}
        </div>

        {/* Pricing Section */}
        <div id="pricing" className="mt-32">
          <div className="text-center mb-16">
            <h2 className="text-4xl lg:text-5xl font-bold mb-4 text-foreground">
              {t('landing.pricing.title')}
            </h2>
            <p className="text-xl text-muted-foreground">
              {t('landing.pricing.subtitle')}
            </p>
          </div>
          
          <div className="grid md:grid-cols-3 gap-8 max-w-6xl mx-auto">
            {plans.map((plan) => (
              <Card
                key={plan.name}
                className={`relative ${plan.popular ? 'ring-2 ring-primary shadow-xl scale-105' : ''}`}
              >
                <CardContent className="pt-6">
                  {plan.popular && (
                    <div className="absolute -top-4 left-1/2 -translate-x-1/2">
                      <span className="px-4 py-1 bg-primary text-primary-foreground text-sm font-semibold rounded-full">
                        {t('landing.pricing.popular')}
                      </span>
                    </div>
                  )}
                  <div className="mb-6">
                    <h3 className="text-2xl font-bold mb-2 text-card-foreground">{plan.name}</h3>
                    <div className="flex items-baseline gap-2">
                      <span className="text-5xl font-bold text-card-foreground">${plan.price}</span>
                      <span className="text-muted-foreground">/mes</span>
                    </div>
                    <p className="text-sm text-muted-foreground mt-2">
                      {plan.messages}
                    </p>
                  </div>
                  <ul className="space-y-3 mb-8">
                    {plan.features.map((feature, idx) => (
                      <li key={idx} className="flex items-start gap-3">
                        <div className="w-5 h-5 rounded-full bg-success/20 flex items-center justify-center flex-shrink-0 mt-0.5">
                          <Check className="w-3 h-3 text-success" />
                        </div>
                        <span className="text-card-foreground">{feature}</span>
                      </li>
                    ))}
                  </ul>
                  <Button asChild className="w-full" variant={plan.popular ? 'default' : 'secondary'}>
                    <Link to="/register">{t('landing.pricing.basic.cta')}</Link>
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>

        {/* CTA Section */}
        <Card className="mt-32 bg-primary text-primary-foreground border-0 text-center py-16">
          <CardContent>
            <h2 className="text-4xl font-bold mb-4">{t('landing.ctaSection.title')}</h2>
            <p className="text-xl text-primary-foreground/90 mb-8 max-w-2xl mx-auto">
              {t('landing.ctaSection.subtitle')}
            </p>
            <Button asChild size="lg" variant="secondary" className="bg-background text-primary hover:bg-background/90">
              <Link to="/register">
                {t('landing.ctaSection.button')}
                <ArrowRight className="w-5 h-5 ml-2" />
              </Link>
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Footer */}
      <footer className="border-t border-border mt-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="text-center text-muted-foreground">
            <p>{t('landing.footer.copyright')}</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
