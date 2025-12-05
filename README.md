# Confidential On-chain Randomized Controlled Trials (RCTs)

The **Confidential On-chain Randomized Controlled Trials (RCTs)** project is a cutting-edge solution designed to provide on-chain tools for conducting randomized controlled trials in the fields of DeSci and medical research. Powered by **Zama's Fully Homomorphic Encryption technology**, our platform ensures the protection and confidentiality of participant data during clinical trials, enabling researchers to conduct experiments with an unprecedented level of integrity and ethics.

## Addressing Challenges in Medical Research

Clinical trials are often hindered by concerns over data privacy and integrity. Researchers face challenges related to maintaining the confidentiality of participant data while ensuring transparency and credibility in their findings. Traditional methods often fail to provide the robust security required to uphold both ethical standards and scientific rigor. The need for a reliable mechanism to protect sensitive information without compromising the scientific process is paramount in advancing medical research.

## How FHE Provides a Solution

Our solution utilizes Fully Homomorphic Encryption (FHE), a transformative technology that allows computations to be performed directly on encrypted data without the need for decryption. This means that sensitive information, such as participant grouping (experimental vs. control) and experimental data, can be securely encrypted while still being analyzed. The entire process is implemented using **Zama's open-source libraries**, including **Concrete**, **TFHE-rs**, and the **zama-fhe SDK**, ensuring maximum confidentiality and scientific integrity in clinical trials.

## Key Functionalities

- 🔒 **FHE Encryption of Participant Grouping**: Securely encrypts participant data to maintain the confidentiality of their trial involvement.
- 📊 **Homomorphic Statistical Analysis**: Conducts complex statistical analyses on encrypted data, preserving the privacy of individual participants.
- 📋 **Transparent and Ethical RCTs**: Guarantees the scientific validity and ethical adherence of clinical trials through reliable data practices.
- 💻 **Clinical Trial Management Dashboard**: An intuitive interface for managing trials, tracking participant data, and viewing results, all while ensuring privacy.

## Technology Stack

The **Confidential On-chain RCTs** project leverages a combination of advanced technologies for its implementation:

- **Zama's Fully Homomorphic Encryption (FHE) SDK**
- **Node.js** for backend development
- **Hardhat** or **Foundry** for smart contract deployment
- **Solidity** for smart contract programming
- **Web3.js** for blockchain interaction
- **React.js** for frontend development of the management dashboard

## Directory Structure

Here’s a glimpse into the project's structure:

```
/confidential-rct
│
├── contracts
│   └── Rct_FHE.sol
│
├── src
│   ├── index.js
│   ├── dashboard
│   │   ├── Dashboard.js
│   │   └── Dashboard.css
│   └── utils
│       └── encryption.js
│
├── tests
│   └── Rct_FHE.test.js
│
├── package.json
└── README.md
```

## Installation Instructions

To set up the project, ensure that you have the following prerequisites installed:

- [Node.js](https://nodejs.org) (version 14 or later)
- Hardhat or Foundry for smart contract development

Once you have the prerequisites, follow these steps:

1. **Navigate to your project directory** (do not clone or use any URLs).
2. **Install the required dependencies** by running the command:
    ```bash
    npm install
    ```
   This will also fetch the necessary Zama FHE libraries.

## Build & Run Your Project

After installation, you can compile and run the project with the following commands:

1. **Compile the smart contracts**:
    ```bash
    npx hardhat compile
    ```

2. **Run the tests** to ensure functionality:
    ```bash
    npx hardhat test
    ```

3. **Start the development server** for the frontend dashboard:
    ```bash
    npm start
    ```

4. **Deploy your contracts** (ensure your development environment is set up):
    ```bash
    npx hardhat run scripts/deploy.js
    ```

## Example Code Snippet

Here's a simple code snippet that demonstrates the encryption of participant data using Zama's FHE libraries:

```javascript
const { encryptData, analyzeEncryptedData } = require('./utils/encryption');

async function conductTrial(participants) {
    const encryptedGroups = participants.map(participant => encryptData(participant));

    // Perform analyses on the encrypted data
    const result = await analyzeEncryptedData(encryptedGroups);
    console.log("Trial results:", result);
}

// Sample participant data
const participants = ['Alice', 'Bob', 'Charlie'];
conductTrial(participants);
```

This snippet illustrates how to encrypt participant identities and analyze their data while maintaining confidentiality.

## Acknowledgements

### Powered by Zama

We extend our heartfelt gratitude to the team at Zama for their groundbreaking work and open-source tools that make confidential blockchain applications possible. Their innovative approach to Fully Homomorphic Encryption has empowered us to create a solution that can significantly enhance the integrity and ethics of clinical trials.

---

**Join us in revolutionizing medical research with secure and confidential randomized controlled trials!** 🌐
