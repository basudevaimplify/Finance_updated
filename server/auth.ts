import { RequestHandler } from "express";
import { storage } from "./storage";
import bcrypt from "bcrypt";

// Extend Request interface to include user property
declare global {
  namespace Express {
    interface Request {
      user?: any;
    }
  }
}

// Simple in-memory session store for development
const sessions = new Map<string, any>();

export interface AuthUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: string;
  tenantId: string;
  tenantRole: string;
}

// Simple authentication middleware
export const authMiddleware: RequestHandler = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const sessionToken = authHeader.substring(7);
    const sessionData = sessions.get(sessionToken);
    
    if (sessionData) {
      const user = await storage.getUserById(sessionData.userId);
      
      if (user && user.isActive) {
        req.user = {
          claims: {
            sub: user.id,
            email: user.email,
            first_name: user.firstName,
            last_name: user.lastName
          },
          tenant_id: user.tenantId,
          id: user.id,
          email: user.email
        };
        return next();
      }
    }
  }

  console.log('Authentication failed - no valid session found');
  return res.status(401).json({ message: "Unauthorized" });
};

// Login endpoint
export const login = async (req: any, res: any) => {
  const { email, password } = req.body;
  
  if (!email || !password) {
    return res.status(400).json({ message: "Email and password required" });
  }
  
  try {
    const user = await storage.getUserByEmail(email);
    
    if (!user || !user.isActive) {
      return res.status(401).json({ message: "Invalid credentials" });
    }
    
    const isValidPassword = await bcrypt.compare(password, user.passwordHash || '');
    
    if (!isValidPassword) {
      return res.status(401).json({ message: "Invalid credentials" });
    }
    
    // Generate session token
    const sessionToken = `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    // Store session
    sessions.set(sessionToken, {
      userId: user.id,
      email: user.email,
      role: user.role,
      tenantId: user.tenantId,
      createdAt: Date.now()
    });
    
    res.json({
      success: true,
      user: {
        id: user.id,
        email: user.email,
        first_name: user.firstName,
        last_name: user.lastName,
        role: user.role,
        tenant_id: user.tenantId,
        tenant_role: user.tenantRole,
        is_active: user.isActive
      },
      token: sessionToken
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ message: "Internal server error" });
  }
};

// Get current user
export const getCurrentUser = async (req: any, res: any) => {
  try {
    const userClaims = req.user?.claims;
    
    if (!userClaims) {
      return res.status(401).json({ message: "Unauthorized" });
    }
    
    const user = await storage.getUserById(userClaims.sub);
    
    if (!user || !user.isActive) {
      return res.status(401).json({ message: "User not found or inactive" });
    }
    
    res.json({
      success: true,
      user: {
        id: user.id,
        email: user.email,
        first_name: user.firstName,
        last_name: user.lastName,
        company_name: "Local Development",
        role: user.role,
        tenant_id: user.tenantId,
        tenant_role: user.tenantRole,
        is_active: user.isActive
      }
    });
  } catch (error) {
    console.error('Get current user error:', error);
    res.status(500).json({ message: "Internal server error" });
  }
};

// Logout endpoint
export const logout = async (req: any, res: any) => {
  try {
    const authHeader = req.headers.authorization;
    
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const sessionToken = authHeader.substring(7);
      sessions.delete(sessionToken);
    }
    
    res.json({ success: true, message: "Logged out successfully" });
  } catch (error) {
    console.error('Logout error:', error);
    res.status(500).json({ message: "Internal server error" });
  }
};