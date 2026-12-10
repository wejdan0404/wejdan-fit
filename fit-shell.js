/* Shared shell language is deliberately separate from personal records. */
(() => {
  'use strict';
  const root = document.documentElement;
  const native = root.dataset.fitHost === 'ios';
  const key = 'wejdan-fit-shell-language-v1';
  const copy = Object.freeze({
    ar: {
      home:'اليوم',workout:'تماريني',food:'أكلي',progress:'تقدّمي',more:'المزيد',
      motto:'رحلتك، بطريقتك', skip:'تخطي إلى المحتوى الرئيسي', space:'مساحتك الخاصة',
      pace:'مو سباق.', encouragement:'كل خطوة محسوبة لكِ.',
      mainNav:'التنقل الرئيسي',mobileNav:'التنقل على الجوال',
      selectLanguage:'لغة التنقل: العربية أو الإنجليزية',
      next:'EN',partial:'واجهة التنقل بلغتك؛ تفاصيل التمارين والسجلات متوفرة بالعربية.',
      health:'بيانات صحتي', healthOnIOS:'افتحي «صحتي» من شريط الآيفون. لا تظهر قراءات الساعة داخل واجهة الويب.',
      healthOnWeb:'قراءات «صحتي» متوفرة في تطبيق الآيفون فقط.'
    },
    en:{
      home:'Today',workout:'Workouts',food:'Food',progress:'Progress',more:'More',
      motto:'Your journey, your way', skip:'Skip to main content', space:'Your space',
      pace:'Not a race.', encouragement:'Every step counts.',
      mainNav:'Main navigation',mobileNav:'Mobile navigation',
      selectLanguage:'Navigation language: English or Arabic',
      next:'عربي',partial:'English navigation. Exercise and log details are currently in Arabic.',
      health:'Apple Health', healthOnIOS:'Open Apple Health from the iPhone toolbar. Readings never appear in the web workspace.',
      healthOnWeb:'Apple Health readings are available in the native iPhone app only.'
    }
  });
  let language = 'ar';
  try { if (localStorage.getItem(key) === 'en') language = 'en'; } catch (_) {}
  function text(name) { return copy[language][name]; }
  function apply() {
    root.lang = language;
    root.dir = language === 'ar' ? 'rtl' : 'ltr';
    const button = document.getElementById('shellLanguage');
    if (button) {
      button.textContent = text('next');
      button.setAttribute('aria-label', text('selectLanguage'));
      button.lang = language === 'ar' ? 'en' : 'ar';
    }
    document.querySelectorAll('[data-shell-text]').forEach(el => {el.textContent = text(el.dataset.shellText);});
    document.querySelectorAll('[data-shell-language]').forEach(el => { el.lang = language; });
    document.querySelectorAll('[data-shell-label]').forEach(el => {el.setAttribute('aria-label', text(el.dataset.shellLabel));});
  }
  function init(update) {
    apply();
    document.getElementById('shellLanguage')?.addEventListener('click', () => {
      language = language === 'ar' ? 'en' : 'ar';
      try { localStorage.setItem(key, language); } catch (_) {}
      apply();
      update();
    });
  }
  window.FitShell = Object.freeze({ native, text, init });
})();
