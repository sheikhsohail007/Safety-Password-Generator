import { wordlist } from './wordlist';

export interface PasswordOptions {
  length: number;
  useUppercase: boolean;
  useLowercase: boolean;
  useNumbers: boolean;
  useSymbols: boolean;
  excludeAmbiguous: boolean;
}

export interface PassphraseOptions {
  wordCount: number;
  separator: string;
  capitalize: boolean;
  includeNumber: boolean;
}

const AMBIGUOUS_CHARS = "0OIl1|";

export const generatePassword = (options: PasswordOptions): string => {
  const { length, useUppercase, useLowercase, useNumbers, useSymbols, excludeAmbiguous } = options;
  
  let charset = "";
  if (useLowercase) charset += "abcdefghijklmnopqrstuvwxyz";
  if (useUppercase) charset += "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  if (useNumbers) charset += "0123456789";
  if (useSymbols) charset += "!@#$%^&*()_+~`|}{[]:;?><,./-=";
  
  if (excludeAmbiguous) {
    // Remove ambiguous characters from charset
    for (const char of AMBIGUOUS_CHARS) {
      charset = charset.split(char).join('');
    }
  }
  
  if (charset === "") return "";
  
  let password = "";
  const array = new Uint32Array(length);
  window.crypto.getRandomValues(array);
  
  for (let i = 0; i < length; i++) {
    password += charset[array[i] % charset.length];
  }
  
  return password;
};

export const generatePassphrase = (options: PassphraseOptions): string => {
  const { wordCount, separator, capitalize, includeNumber } = options;
  const words: string[] = [];
  
  const array = new Uint32Array(wordCount);
  window.crypto.getRandomValues(array);
  
  for (let i = 0; i < wordCount; i++) {
    let word = wordlist[array[i] % wordlist.length];
    if (capitalize) {
      word = word.charAt(0).toUpperCase() + word.slice(1);
    }
    words.push(word);
  }

  if (includeNumber) {
     const randomNum = Math.floor(Math.random() * 1000); // Simple random is fine for this part, or use crypto
     const randomPos = Math.floor(Math.random() * words.length);
     words[randomPos] += randomNum;
  }
  
  return words.join(separator);
};

export const calculateStrength = (password: string): { score: number; label: string; color: string; percent: number } => {
  if (!password) return { score: 0, label: 'Empty', color: 'bg-gray-200 dark:bg-gray-700', percent: 0 };

  let score = 0;
  
  // Length contribution
  if (password.length > 8) score += 1;
  if (password.length > 12) score += 1;
  if (password.length > 16) score += 1;
  
  // Character variety contribution
  const hasLower = /[a-z]/.test(password);
  const hasUpper = /[A-Z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  const hasSymbol = /[^A-Za-z0-9]/.test(password);
  
  const varietyCount = [hasLower, hasUpper, hasNumber, hasSymbol].filter(Boolean).length;
  
  if (varietyCount >= 2) score += 1;
  if (varietyCount >= 3) score += 1;
  if (varietyCount === 4) score += 1; // Bonus for all types

  // Penalties for common patterns (simplified)
  if (/^[a-z]+$/.test(password)) score = Math.min(score, 2); // Only lowercase
  if (/^[0-9]+$/.test(password)) score = Math.min(score, 1); // Only numbers
  
  // Cap score at 5 (0-5 scale)
  score = Math.min(score, 5);
  
  const percent = (score / 5) * 100;

  // Map to labels and colors
  switch (score) {
    case 0: return { score, label: 'Very Weak', color: 'bg-red-500', percent };
    case 1: return { score, label: 'Weak', color: 'bg-orange-500', percent };
    case 2: return { score, label: 'Fair', color: 'bg-yellow-500', percent };
    case 3: return { score, label: 'Good', color: 'bg-lime-500', percent };
    case 4: return { score, label: 'Strong', color: 'bg-green-500', percent };
    case 5: return { score, label: 'Very Strong', color: 'bg-emerald-500', percent };
    default: return { score, label: 'Unknown', color: 'bg-gray-200 dark:bg-gray-700', percent: 0 };
  }
};
