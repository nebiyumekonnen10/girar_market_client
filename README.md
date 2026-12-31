# Girar Market Storefront

Girar Market is an online grocery store inspired by Ethiopian food and culture. The storefront is part of my Java Development Academy Capstone 3 project.

I wanted to create a shopping experience that feels like a real grocery store while making traditional Ethiopian products easy to discover.

## Features

- Browse 87 products across 9 departments
- Search for products
- Filter by category, subcategory and price
- Reset product filters
- Register and log in
- Add products directly to the shopping cart
- Update product quantities
- Remove individual cart items
- Save products for later
- Discover suggested product pairings
- View and update customer profiles
- Review cart totals and place orders
- Responsive desktop and mobile layouts

## Design

The storefront uses the Girar brand from my previous Capstone project, Girar POS.

I chose a green color palette, grocery product photography and a clean layout to create a familiar shopping experience.

Ethiopian products are prioritized in the catalog while the original grocery products remain available.

## Technologies

| Technology | Purpose |
| --- | --- |
| HTML | Page structure |
| CSS | Styling and responsive layouts |
| JavaScript | Storefront functionality |
| REST API | Communication with the backend |
| JSON | Data exchange |
| JWT | Authenticated API requests |
| Local Storage | Browser based saved products |
| WebP | Optimized product images |
| Git and GitHub | Version control |

## Getting Started

### 1. Clone the Repository

```bash
git clone https://github.com/nebiyumekonnen10/girar_market_client.git
```

### 2. Set Up the Backend

The storefront requires the Girar Market Spring Boot API and MySQL database.

Follow the setup instructions in the backend repository:

https://github.com/nebiyumekonnen10/girar_market

### 3. Configure the API Connection

Open config.js and confirm that the API address is:

```javascript
const config = {
    baseUrl: 'http://localhost:8080'
};
```

### 4. Run the Storefront

Open the project in IntelliJ IDEA.

Open index.html using the IntelliJ browser launch option.

Alternatively, with Node.js installed, run the following command from the frontend project directory:

```powershell
npx --yes http-server . -a 127.0.0.1 -p 8090 -c-1
```

Open http://127.0.0.1:8090/index.html in your browser.

The frontend server and backend API must run separately.

Make sure the Spring Boot application is running before browsing products, logging in or placing orders.

## Project Structure

```text
girar_market_client/
    index.html
    market.css
    market.js
    catalog.js
    config.js
    images/
```

| File | Purpose |
| --- | --- |
| index.html | Main storefront page |
| market.css | Custom storefront styling |
| market.js | Shopping and interface functionality |
| catalog.js | Catalog information and product presentation |
| config.js | Backend API configuration |
| images/ | Product images and branding assets |

Unused starter scripts, styles and templates were removed after the custom storefront was verified.

## Shopping Experience

Customers can browse the catalog without logging in.

Authentication is required for shopping cart operations, profile management and checkout.

The storefront communicates with the backend API to retrieve products, manage customer information and create orders.

Each authenticated customer has an independent shopping cart and profile.

## Testing

The table below records the original storefront milestone. The integrated storefront also passed restaurant customization, shared cart, checkout and working environment acceptance checks.

| Test Area | Result |
| --- | --- |
| Storefront acceptance | 11 of 11 passed |
| Customer isolation | 5 of 5 passed |
| Catalog image verification | 87 of 87 passed |
| Final website inspection | 6 of 6 passed |
| Final storefront verification | 6 of 6 passed |

Testing included product filters, cart quantities, individual item removal, saved products, checkout, responsive layouts and browser console inspection.

## Current Limitations

- The backend must be running for live shopping operations.
- Saved products are stored locally in the browser.
- Checkout does not process real payments.
- Online orders currently support store pickup.

## Screenshots

### Homepage

![Girar Market homepage](docs/screenshots/01_homepage.png)

### Product Catalog

![Product catalog](docs/screenshots/02_product_catalog.png)

### Product Filters

![Product filters](docs/screenshots/03_product_filters.png)

### Product Details

![Product details](docs/screenshots/04_product_details.png)

### Shopping Cart

![Shopping cart](docs/screenshots/05_shopping_cart.png)

### Saved Products

![Saved products](docs/screenshots/06_saved_products.png)

### Customer Profile

![Customer profile](docs/screenshots/07_customer_profile.png)

### Checkout

![Checkout](docs/screenshots/08_checkout.png)

### Mobile Layout

![Mobile layout](docs/screenshots/10_mobile_layout.png)

## Related Links

Backend Repository:
https://github.com/nebiyumekonnen10/girar_market

Project Board:
https://github.com/users/nebiyumekonnen10/projects/8/views/1

## Restaurant Ordering

The restaurant page includes four signature platters, four customizable platter types, three drink flavors and four sides.

Customers can choose platter sizes, preparation styles, ingredients and extra portions. The backend calculates the price before the item is added to the cart.

Restaurant and grocery products share the same cart and pickup checkout. Completed checkouts appear as online orders in Girar POS.

### Additional Files

| File | Purpose |
| --- | --- |
| restaurant.js | Restaurant menu and customization |
| restaurant.css | Restaurant layouts and responsive styling |
| restaurant_images/ | 15 optimized restaurant image assets |

The restaurant food images were created using AI for this academic storefront.

### Integration Documentation

- [Girar Market API](https://github.com/nebiyumekonnen10/girar_market)
- [Girar POS](https://github.com/nebiyumekonnen10/girar_pos)
- [Integration Guide](https://github.com/nebiyumekonnen10/girar_market/blob/main/docs/integration_guide.md)

The existing screenshots document the original grocery storefront.

## Author

Nebiyu Mekonnen

Java Development Academy

Capstone 3 | Girar Market | 2026
