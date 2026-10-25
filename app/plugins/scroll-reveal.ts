import { defineNuxtPlugin } from '#app'

export default defineNuxtPlugin((nuxtApp) => {
  let observer: IntersectionObserver | null = null

  const getObserver = (): IntersectionObserver | null => {
    if (typeof window === 'undefined') return null
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return null
    if (!('IntersectionObserver' in window)) return null

    if (!observer) {
      observer = new IntersectionObserver(
        (entries, obs) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              const target = entry.target as HTMLElement
              target.classList.add('is-revealed')
              obs.unobserve(target)
            }
          })
        },
        {
          // Trigger when ~15–20% of the element is visible
          threshold: 0.15,
          rootMargin: '0px 0px -40px 0px'
        }
      )
    }
    return observer
  }

  // Scan and register declarative [data-reveal] elements and [data-reveal-stagger] containers
  const observeAll = () => {
    if (typeof window === 'undefined') return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const obs = getObserver()
    if (!obs) return

    // Auto-stagger containers: assign calculated delays to child elements
    const staggerContainers = document.querySelectorAll<HTMLElement>('[data-reveal-stagger]')
    staggerContainers.forEach((container) => {
      const step = parseInt(container.getAttribute('data-reveal-stagger') || '120', 10)
      const baseDelay = parseInt(container.getAttribute('data-reveal-base-delay') || '0', 10)
      const children = Array.from(container.children) as HTMLElement[]
      children.forEach((child, index) => {
        if (!child.style.getPropertyValue('--reveal-delay')) {
          child.style.setProperty('--reveal-delay', `${baseDelay + index * step}ms`)
        }
        if (!child.hasAttribute('data-reveal')) {
          const containerEffect = container.getAttribute('data-reveal-child-effect') || 'fade-up'
          child.setAttribute('data-reveal', containerEffect)
        }
      })
    })

    // Observe all unrevealed elements
    const elements = document.querySelectorAll<HTMLElement>('[data-reveal]:not(.is-revealed)')
    elements.forEach((el) => {
      el.classList.add('reveal-item')
      obs.observe(el)
    })
  }

  // Register Vue directive `v-reveal` with both SSR support and Client IntersectionObserver
  nuxtApp.vueApp.directive('reveal', {
    // SSR hook: outputs data-reveal and style custom property directly into initial HTML
    getSSRProps(binding) {
      let effect = 'fade-up'
      let delay: number | null = null
      let duration: number | null = null

      if (typeof binding.value === 'string') {
        effect = binding.value || 'fade-up'
      } else if (binding.value && typeof binding.value === 'object') {
        effect = binding.value.effect || 'fade-up'
        if (typeof binding.value.delay === 'number') delay = binding.value.delay
        if (typeof binding.value.duration === 'number') duration = binding.value.duration
      }

      const styles: string[] = []
      if (delay !== null) styles.push(`--reveal-delay: ${delay}ms`)
      if (duration !== null) styles.push(`--reveal-duration: ${duration}ms`)

      return {
        'data-reveal': effect,
        class: 'reveal-item',
        style: styles.length ? styles.join('; ') : undefined
      }
    },

    mounted(el: HTMLElement, binding) {
      if (typeof window === 'undefined') return
      const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      if (prefersReducedMotion) {
        el.classList.add('is-revealed')
        return
      }

      el.classList.add('reveal-item')

      let effect = 'fade-up'
      let delay: number | null = null
      let duration: number | null = null

      if (typeof binding.value === 'string') {
        effect = binding.value || 'fade-up'
      } else if (binding.value && typeof binding.value === 'object') {
        effect = binding.value.effect || 'fade-up'
        if (typeof binding.value.delay === 'number') delay = binding.value.delay
        if (typeof binding.value.duration === 'number') duration = binding.value.duration
      }

      if (!el.getAttribute('data-reveal')) {
        el.setAttribute('data-reveal', effect)
      }

      if (delay !== null && !el.style.getPropertyValue('--reveal-delay')) {
        el.style.setProperty('--reveal-delay', `${delay}ms`)
      }
      if (duration !== null && !el.style.getPropertyValue('--reveal-duration')) {
        el.style.setProperty('--reveal-duration', `${duration}ms`)
      }

      const obs = getObserver()
      if (obs) {
        obs.observe(el)
      } else {
        el.classList.add('is-revealed')
      }
    },

    unmounted(el: HTMLElement) {
      if (observer) {
        observer.unobserve(el)
      }
    }
  })

  // Client-only setup
  if (typeof window !== 'undefined') {
    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (!prefersReducedMotion && 'IntersectionObserver' in window) {
      document.documentElement.classList.add('js-reveal-ready')
    }

    // Hook into Nuxt page navigation to re-scan for new elements
    nuxtApp.hook('page:finish', () => {
      setTimeout(observeAll, 60)
    })

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', () => setTimeout(observeAll, 40))
    } else {
      setTimeout(observeAll, 40)
    }

    window.addEventListener('load', () => setTimeout(observeAll, 100))
  }
})
