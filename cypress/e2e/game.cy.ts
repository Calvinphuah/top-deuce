/** In seed 8 you hold 3♦, so you start: 3D 4C 6H 7S 8D 8S 9S JC QD KC 2D 2C 2H. */
const HUMAN_STARTS_SEED = 8
/** Bots wait 800ms per move in dev; the e2e server runs them faster, but allow for a slow machine. */
const BOT_TURNS_TIMEOUT = 15000

const app = () => cy.window().its('__bigTwo')

function startSeededGame() {
  cy.visit('/')
  // .then for actions: .invoke() is a retrying query, meant only for reading (Cypress docs).
  app().then((api) => api!.newGame(HUMAN_STARTS_SEED))
  cy.get('[data-cy="turn-label"]').should('have.text', 'Your turn')
}

describe('Top Deuce', () => {
  beforeEach(startSeededGame)

  it('deals you 13 cards and draws the table', () => {
    app().invoke('view').its('hand').should('have.length', 13)
    cy.get('[data-cy="table"] canvas').should('be.visible')
    cy.get('[data-cy="table"]').screenshot('table')
  })

  it('keeps Play disabled until a card is selected', () => {
    cy.get('[data-cy="play"]').should('be.disabled')
    app().then((api) => api!.select(['3D']))
    cy.get('[data-cy="play"]').should('be.enabled')
  })

  it('refuses a pass when you are leading', () => {
    cy.get('[data-cy="pass"]').click()
    cy.get('[data-cy="error"]').should('have.text', 'You must play when leading')
  })

  it('plays the 3 of diamonds and waits for the bots', () => {
    app().then((api) => api!.select(['3D']))
    cy.get('[data-cy="play"]').click()
    cy.get('[data-cy="error"]').should('not.exist')
    app().invoke('view').its('hand').should('have.length', 12)
    cy.get('[data-cy="turn-label"]', { timeout: BOT_TURNS_TIMEOUT }).should(
      'have.text',
      'Your turn',
    )
    app().invoke('view').its('log.0').should('eq', 'You played 3♦')
  })

  it('picks the same game back up after a page reload', () => {
    app()
      .invoke('view')
      .its('gameId')
      .then((gameId) => {
        cy.reload()
        app().invoke('view').should('not.be.null').its('gameId').should('eq', gameId)
        app().invoke('view').its('hand').should('have.length', 13)
      })
  })

  it('switches the hand between rank and suit order with one Sort button', () => {
    const byNumber = [
      '3D',
      '4C',
      '6H',
      '7S',
      '8D',
      '8S',
      '9S',
      '11C',
      '12D',
      '13C',
      '15D',
      '15C',
      '15H',
    ]
    const bySuit = [
      '3D',
      '8D',
      '12D',
      '15D',
      '4C',
      '11C',
      '13C',
      '15C',
      '6H',
      '15H',
      '7S',
      '8S',
      '9S',
    ]
    app().invoke('handOrder').should('deep.equal', byNumber)

    cy.get('[data-cy="sort"]').should('have.attr', 'data-mode', 'number').click()
    app().invoke('handOrder').should('deep.equal', bySuit)
    cy.get('[data-cy="sort"]').should('have.attr', 'data-mode', 'suit').click()
    app().invoke('handOrder').should('deep.equal', byNumber)
  })

  it('says so when the saved game no longer exists', () => {
    cy.visit('/', {
      onBeforeLoad(win) {
        win.sessionStorage.setItem('bigTwo.gameId', 'gone')
      },
    })
    cy.get('[data-cy="error"]').should('have.text', 'That game has ended. Start a new game.')
    cy.get('[data-cy="table"]').should('not.exist')
  })
})
