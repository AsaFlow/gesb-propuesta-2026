const form = document.querySelector('.simon-form')
const level = form.elements.nivel
const campus = form.elements.plantel
const phone = form.elements.telefono
const campuses = [...campus.options].filter(option => option.value)
const initialLevel = new URLSearchParams(location.search).get('nivel')

function filterCampuses() {
  const selected = campus.value
  const options = campuses.filter(option => !level.value || option.dataset.levels.split(',').includes(level.value))
  campus.replaceChildren(campus.options[0], ...options)
  campus.value = options.some(option => option.value === selected) ? selected : ''
}

if ([...level.options].some(option => option.value === initialLevel)) level.value = initialLevel
filterCampuses()
level.addEventListener('change', filterCampuses)
phone.addEventListener('input', () => phone.setCustomValidity(''))

form.addEventListener('submit', event => {
  event.preventDefault()
  const data = new FormData(form)
  const number = data.get('telefono').replace(/\D/g, '').replace(/^52(?=\d{10}$)/, '')
  if (!/^\d{10}$/.test(number)) {
    phone.setCustomValidity('Escribe un teléfono de 10 dígitos.')
    phone.reportValidity()
    return
  }

  const locationOption = campus.selectedOptions[0]
  const email = data.get('correo').trim()
  const message = [
    'Hola, me gustaría solicitar un Día Simón.',
    `Mi nombre es ${data.get('nombre').trim()}.`,
    `Mi teléfono es ${number}.`,
    `La edad del alumno es ${data.get('edad')} años.`,
  ]
  if (level.value) message.push(`Me interesa ${level.selectedOptions[0].textContent}.`)
  if (campus.value) message.push(`El plantel que me interesa es ${locationOption.textContent}.`)
  if (email) message.push(`Mi correo electrónico es ${email}.`)
  message.push('¿Me orientan sobre las fechas disponibles y qué debemos llevar?')

  const url = new URL(document.querySelector('.simon-direct').href)
  if (locationOption.dataset.phone) url.searchParams.set('phone', locationOption.dataset.phone)
  url.searchParams.set('text', message.join('\n'))
  location.assign(url)
})

form.hidden = false
